mod audio;
mod dsp;
mod projects;

use audio::engine::{
    AudioDeviceEntry, NativeMeterFrame, RecordedPcmPayload, WasapiEngine, WasapiStatsSnapshot,
};
use dsp::denoise::{
    apply_spectral_noise_reduction, estimate_noise_profile, estimate_noise_profile_auto,
};
use dsp::flac_enc::encode_flac;
use dsp::loudness::{normalize_audio_channels_to_lufs, LoudnessNormalizeResult};
use dsp::pitch_yin::{detect_pitch_yin, YinResult};
use dsp::time_stretch::process_backing_pitch_tempo;
use projects::{
    atomic_write_bytes, delete_project_entry, load_project_bytes, reconcile_and_list_projects,
    resolve_root_dir, save_project_entry, update_project_meta_entry, ProjectHubConfigSnapshot,
    SongMetaPatch, SongProjectSummary,
};
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::fs::OpenOptions;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{Manager, State};
use tauri_plugin_dialog::DialogExt;

const MAX_RUNTIME_LOG_LINES: usize = 200;
const MAX_LOG_FILE_BYTES: u64 = 512 * 1024;
const MAX_DIAGNOSTICS_EXPORT_BYTES: usize = 4 * 1024 * 1024;

static RUNTIME_LOG_BUFFER: OnceLock<Mutex<VecDeque<String>>> = OnceLock::new();
static LOG_DIR_PATH: OnceLock<PathBuf> = OnceLock::new();

fn runtime_log_buffer() -> &'static Mutex<VecDeque<String>> {
    RUNTIME_LOG_BUFFER.get_or_init(|| Mutex::new(VecDeque::with_capacity(MAX_RUNTIME_LOG_LINES)))
}

fn active_log_dir() -> PathBuf {
    LOG_DIR_PATH
        .get()
        .cloned()
        .unwrap_or_else(|| std::env::temp_dir().join("harpstudio_logs"))
}

fn push_runtime_log(level: &str, source: &str, message: &str) {
    let ts_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let sanitized: String = message.chars().take(1200).collect();
    let line = format!("[{ts_ms}][{level}][{source}] {sanitized}");

    if let Ok(mut buf) = runtime_log_buffer().lock() {
        if buf.len() >= MAX_RUNTIME_LOG_LINES {
            buf.pop_front();
        }
        buf.push_back(line.clone());
    }

    let dir = active_log_dir();
    if std::fs::create_dir_all(&dir).is_ok() {
        let log_file = dir.join("harpstudio-runtime.log");
        if let Ok(meta) = std::fs::metadata(&log_file) {
            if meta.len() > MAX_LOG_FILE_BYTES {
                let prev = dir.join("harpstudio-runtime.prev.log");
                let _ = std::fs::rename(&log_file, prev);
            }
        }
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&log_file) {
            let _ = writeln!(file, "{line}");
        }
    }
}

fn install_panic_hook() {
    let default_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let location = info
            .location()
            .map(|l| format!("{}:{}:{}", l.file(), l.line(), l.column()))
            .unwrap_or_else(|| "unknown".to_string());
        let payload = if let Some(s) = info.payload().downcast_ref::<&str>() {
            (*s).to_string()
        } else if let Some(s) = info.payload().downcast_ref::<String>() {
            s.clone()
        } else {
            "non-string panic payload".to_string()
        };
        let msg = format!("Panic at {location}: {payload}");
        push_runtime_log("PANIC", "rust", &msg);

        let dir = active_log_dir();
        if std::fs::create_dir_all(&dir).is_ok() {
            let _ = std::fs::write(dir.join("panic-last.log"), &msg);
        }
        default_hook(info);
    }));
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct NativeDiagnosticsSnapshot {
    app_version: String,
    os: String,
    arch: String,
    log_dir: String,
    wasapi_inputs: Vec<AudioDeviceEntry>,
    wasapi_outputs: Vec<AudioDeviceEntry>,
    wasapi_stats: WasapiStatsSnapshot,
    recent_logs: Vec<String>,
    last_panic: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenedFilePayload {
    name: String,
    path: String,
    data: Vec<u8>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SaveResult {
    saved: bool,
    file_path: Option<String>,
}

fn path_to_string(p: &Path) -> String {
    p.to_string_lossy().to_string()
}

fn file_name_from_path(p: &Path) -> String {
    p.file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "audio".to_string())
}

const MAX_AUDIO_FILE_BYTES: u64 = 500 * 1024 * 1024; // 500 MB
const MAX_PROJECT_FILE_BYTES: u64 = 1024 * 1024 * 1024; // 1 GB

fn read_file_with_limit(path: &Path, max_bytes: u64, label: &str) -> Result<Vec<u8>, String> {
    let meta = std::fs::metadata(path).map_err(|e| e.to_string())?;
    if meta.len() > max_bytes {
        let limit_mb = max_bytes / (1024 * 1024);
        let actual_mb = meta.len() / (1024 * 1024);
        return Err(format!(
            "{label}体积过大（{actual_mb} MB），已超过 {limit_mb} MB 上限"
        ));
    }
    std::fs::read(path).map_err(|e| e.to_string())
}

#[tauri::command]
async fn open_audio_file(app: tauri::AppHandle) -> Result<Option<OpenedFilePayload>, String> {
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("选择伴奏音频文件")
            .add_filter("音频文件", &["mp3", "wav", "flac", "ogg", "m4a", "aac"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    let data = read_file_with_limit(&path_buf, MAX_AUDIO_FILE_BYTES, "音频文件")?;
    Ok(Some(OpenedFilePayload {
        name: file_name_from_path(&path_buf),
        path: path_to_string(&path_buf),
        data,
    }))
}

#[tauri::command]
async fn save_audio_file(
    app: tauri::AppHandle,
    default_name: String,
    data: Vec<u8>,
    format: Option<String>,
) -> Result<SaveResult, String> {
    let is_mp4 = format.as_deref() == Some("mp4") || default_name.ends_with(".mp4");
    let is_webm = format.as_deref() == Some("webm") || default_name.ends_with(".webm");
    let is_mp3 = format.as_deref() == Some("mp3") || default_name.ends_with(".mp3");
    let is_flac = format.as_deref() == Some("flac") || default_name.ends_with(".flac");
    let title = if is_mp4 || is_webm {
        "导出成品视频"
    } else {
        "导出成品音频"
    };
    let (filter_name, ext) = if is_mp4 {
        ("MP4 高清视频", "mp4")
    } else if is_webm {
        ("WebM 高清视频", "webm")
    } else if is_mp3 {
        ("MP3 高品质音频 (320kbps)", "mp3")
    } else if is_flac {
        ("FLAC 无损压缩音频", "flac")
    } else {
        ("WAV 无损音频", "wav")
    };

    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title(title)
            .set_file_name(&default_name)
            .add_filter(filter_name, &[ext])
            .blocking_save_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(file_path) = picked else {
        return Ok(SaveResult {
            saved: false,
            file_path: None,
        });
    };
    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path_buf, data).map_err(|e| e.to_string())?;
    Ok(SaveResult {
        saved: true,
        file_path: Some(path_to_string(&path_buf)),
    })
}

#[tauri::command]
async fn open_project_file(app: tauri::AppHandle) -> Result<Option<OpenedFilePayload>, String> {
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("打开 HarpStudio 工程文件")
            .add_filter("HarpStudio 工程 (*.harpproj)", &["harpproj"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    let data = read_file_with_limit(&path_buf, MAX_PROJECT_FILE_BYTES, "工程文件")?;
    Ok(Some(OpenedFilePayload {
        name: file_name_from_path(&path_buf),
        path: path_to_string(&path_buf),
        data,
    }))
}

#[tauri::command]
async fn save_project_file(
    app: tauri::AppHandle,
    default_name: String,
    data: Vec<u8>,
) -> Result<SaveResult, String> {
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("保存 HarpStudio 工程文件")
            .set_file_name(&default_name)
            .add_filter("HarpStudio 工程 (*.harpproj)", &["harpproj"])
            .blocking_save_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(file_path) = picked else {
        return Ok(SaveResult {
            saved: false,
            file_path: None,
        });
    };
    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path_buf, data).map_err(|e| e.to_string())?;
    Ok(SaveResult {
        saved: true,
        file_path: Some(path_to_string(&path_buf)),
    })
}

#[tauri::command]
async fn open_harppack_file(app: tauri::AppHandle) -> Result<Option<OpenedFilePayload>, String> {
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("导入 HarpStudio 练琴分享包 (.harppack)")
            .add_filter("HarpStudio 分享包 (*.harppack)", &["harppack"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    let data = read_file_with_limit(&path_buf, MAX_PROJECT_FILE_BYTES, "分享包文件")?;
    Ok(Some(OpenedFilePayload {
        name: file_name_from_path(&path_buf),
        path: path_to_string(&path_buf),
        data,
    }))
}

#[tauri::command]
async fn save_harppack_file(
    app: tauri::AppHandle,
    default_name: String,
    data: Vec<u8>,
) -> Result<SaveResult, String> {
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("导出 HarpStudio 练琴分享包 (.harppack)")
            .set_file_name(&default_name)
            .add_filter("HarpStudio 分享包 (*.harppack)", &["harppack"])
            .blocking_save_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(file_path) = picked else {
        return Ok(SaveResult {
            saved: false,
            file_path: None,
        });
    };
    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path_buf, data).map_err(|e| e.to_string())?;
    Ok(SaveResult {
        saved: true,
        file_path: Some(path_to_string(&path_buf)),
    })
}

#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PersistedHubConfig {
    custom_dir: Option<String>,
}

fn hub_config_file_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let app_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    Ok(app_dir.join("project_hub_config.json"))
}

fn read_custom_hub_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    let cfg_path = hub_config_file_path(app).ok()?;
    let bytes = std::fs::read(cfg_path).ok()?;
    let parsed = serde_json::from_slice::<PersistedHubConfig>(&bytes).ok()?;
    parsed
        .custom_dir
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
}

fn write_custom_hub_dir(app: &tauri::AppHandle, custom_dir: Option<&str>) -> Result<(), String> {
    let cfg_path = hub_config_file_path(app)?;
    let cfg = PersistedHubConfig {
        custom_dir: custom_dir
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty()),
    };
    let json = serde_json::to_vec_pretty(&cfg).map_err(|e| e.to_string())?;
    atomic_write_bytes(&cfg_path, &json)
}

fn resolve_hub_config_for_app(app: &tauri::AppHandle) -> Result<ProjectHubConfigSnapshot, String> {
    let app_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let fallback_app_dir = app_dir.join("projects");
    let default_docs_dir = app
        .path()
        .document_dir()
        .map(|d| d.join("HarpStudio").join("Projects"))
        .unwrap_or_else(|_| fallback_app_dir.clone());
    let custom = read_custom_hub_dir(app);
    resolve_root_dir(custom.as_deref(), &default_docs_dir, &fallback_app_dir)
}

#[tauri::command]
fn project_hub_get_config(app: tauri::AppHandle) -> Result<ProjectHubConfigSnapshot, String> {
    resolve_hub_config_for_app(&app)
}

#[tauri::command]
fn project_hub_set_dir(
    app: tauri::AppHandle,
    custom_dir: Option<String>,
) -> Result<ProjectHubConfigSnapshot, String> {
    write_custom_hub_dir(&app, custom_dir.as_deref())?;
    resolve_hub_config_for_app(&app)
}

#[tauri::command]
async fn project_hub_pick_dir(
    app: tauri::AppHandle,
) -> Result<Option<ProjectHubConfigSnapshot>, String> {
    let app_clone = app.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app_clone
            .dialog()
            .file()
            .set_title("选择曲目与项目中心存储文件夹")
            .blocking_pick_folder()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(folder_path) = picked else {
        return Ok(None);
    };
    let path_buf = folder_path.into_path().map_err(|e| e.to_string())?;
    let path_str = path_to_string(&path_buf);
    write_custom_hub_dir(&app, Some(&path_str))?;
    Ok(Some(resolve_hub_config_for_app(&app)?))
}

#[tauri::command]
fn project_hub_open_dir(app: tauri::AppHandle) -> Result<(), String> {
    let cfg = resolve_hub_config_for_app(&app)?;
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&cfg.root_dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn project_hub_list(app: tauri::AppHandle) -> Result<Vec<SongProjectSummary>, String> {
    let cfg = resolve_hub_config_for_app(&app)?;
    reconcile_and_list_projects(Path::new(&cfg.root_dir))
}

#[tauri::command]
async fn project_hub_save(
    app: tauri::AppHandle,
    request: tauri::ipc::Request<'_>,
) -> Result<SongProjectSummary, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected raw binary payload for project_hub_save".to_string());
    };
    if bytes.len() < 4 {
        return Err("Invalid project_hub_save payload header".to_string());
    }
    let meta_len = u32::from_le_bytes(bytes[0..4].try_into().map_err(|_| "Bad header")?) as usize;
    if 4 + meta_len > bytes.len() {
        return Err("Truncated project metadata header".to_string());
    }
    let summary =
        serde_json::from_slice::<SongProjectSummary>(&bytes[4..4 + meta_len]).map_err(|e| e.to_string())?;
    let project_bytes = bytes[4 + meta_len..].to_vec();
    let cfg = resolve_hub_config_for_app(&app)?;

    tauri::async_runtime::spawn_blocking(move || {
        save_project_entry(Path::new(&cfg.root_dir), summary, &project_bytes)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn project_hub_load(
    app: tauri::AppHandle,
    id: String,
) -> Result<tauri::ipc::Response, String> {
    let cfg = resolve_hub_config_for_app(&app)?;
    let data = tauri::async_runtime::spawn_blocking(move || {
        load_project_bytes(Path::new(&cfg.root_dir), &id)
    })
    .await
    .map_err(|e| e.to_string())??;
    Ok(tauri::ipc::Response::new(data))
}

#[tauri::command]
fn project_hub_delete(app: tauri::AppHandle, id: String) -> Result<bool, String> {
    let cfg = resolve_hub_config_for_app(&app)?;
    delete_project_entry(Path::new(&cfg.root_dir), &id)
}

#[tauri::command]
fn project_hub_update_meta(
    app: tauri::AppHandle,
    id: String,
    patch: SongMetaPatch,
) -> Result<Option<SongProjectSummary>, String> {
    let cfg = resolve_hub_config_for_app(&app)?;
    update_project_meta_entry(Path::new(&cfg.root_dir), &id, patch)
}

#[tauri::command]
fn window_minimize(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.minimize();
    }
}

#[tauri::command]
fn window_is_maximized(app: tauri::AppHandle) -> bool {
    app.get_webview_window("main")
        .and_then(|win| win.is_maximized().ok())
        .unwrap_or(false)
}

#[tauri::command]
fn window_toggle_maximize(app: tauri::AppHandle) -> bool {
    if let Some(win) = app.get_webview_window("main") {
        let was_max = win.is_maximized().unwrap_or(false);
        if was_max {
            let _ = win.unmaximize();
        } else {
            let _ = win.maximize();
        }
        return !was_max;
    }
    false
}

#[tauri::command]
fn window_close(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.close();
    }
}

#[tauri::command]
fn dsp_detect_pitch_yin(
    samples: Vec<f32>,
    sample_rate: f32,
    threshold: Option<f32>,
) -> Option<YinResult> {
    detect_pitch_yin(&samples, sample_rate, threshold.unwrap_or(0.15))
}

#[tauri::command]
fn dsp_estimate_noise_profile(samples: Vec<f32>) -> Vec<f32> {
    estimate_noise_profile(&samples)
}

#[tauri::command]
fn dsp_estimate_noise_profile_auto(samples: Vec<f32>) -> Vec<f32> {
    estimate_noise_profile_auto(&samples)
}

#[tauri::command]
fn dsp_denoise_channel(
    samples: Vec<f32>,
    noise_profile: Vec<f32>,
    reduction_db: Option<f32>,
    sensitivity: Option<f32>,
) -> Vec<f32> {
    apply_spectral_noise_reduction(
        &samples,
        &noise_profile,
        reduction_db.unwrap_or(14.0),
        sensitivity.unwrap_or(1.45),
    )
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LufsCommandOutput {
    channels: Vec<Vec<f32>>,
    result: LoudnessNormalizeResult,
}

#[tauri::command]
fn dsp_normalize_lufs(
    mut channels: Vec<Vec<f32>>,
    sample_rate: f64,
    target_lufs: Option<f64>,
    max_peak_db: Option<f64>,
) -> LufsCommandOutput {
    let result = normalize_audio_channels_to_lufs(
        &mut channels,
        sample_rate,
        target_lufs.unwrap_or(-14.0),
        max_peak_db.unwrap_or(-1.0),
    );
    LufsCommandOutput { channels, result }
}

#[tauri::command]
fn dsp_encode_flac(channels: Vec<Vec<f32>>, sample_rate: usize) -> Result<Vec<u8>, String> {
    encode_flac(&channels, sample_rate)
}

static LATEST_STRETCH_JOB_ID: AtomicU32 = AtomicU32::new(0);
const MAX_STRETCH_IPC_BYTES: usize = 256 * 1024 * 1024;

#[tauri::command]
async fn dsp_process_backing_pitch_tempo(
    request: tauri::ipc::Request<'_>,
) -> Result<tauri::ipc::Response, String> {
    let bytes = match request.body() {
        tauri::ipc::InvokeBody::Raw(raw) => raw.clone(),
        tauri::ipc::InvokeBody::Json(_) => {
            return Err("Expected binary raw payload for dsp_process_backing_pitch_tempo".to_string());
        }
    };
    if bytes.len() < 24 || bytes.len() > MAX_STRETCH_IPC_BYTES {
        return Err(format!("Invalid stretch payload size: {}", bytes.len()));
    }
    let ch_count = u32::from_le_bytes(bytes[0..4].try_into().map_err(|_| "bad header")?) as usize;
    let frames = u32::from_le_bytes(bytes[4..8].try_into().map_err(|_| "bad header")?) as usize;
    let _sample_rate = u32::from_le_bytes(bytes[8..12].try_into().map_err(|_| "bad header")?);
    let tempo_rate = f32::from_le_bytes(bytes[12..16].try_into().map_err(|_| "bad header")?);
    let pitch_semitones = f32::from_le_bytes(bytes[16..20].try_into().map_err(|_| "bad header")?);
    let job_id = u32::from_le_bytes(bytes[20..24].try_into().map_err(|_| "bad header")?);

    if !(1..=2).contains(&ch_count) || frames == 0 {
        return Err("Invalid channel count or frame length".to_string());
    }
    let expected_bytes = 24usize
        .checked_add(
            ch_count
                .checked_mul(frames)
                .and_then(|n| n.checked_mul(4))
                .ok_or_else(|| "Payload dimension overflow".to_string())?,
        )
        .ok_or_else(|| "Payload size overflow".to_string())?;
    if bytes.len() != expected_bytes {
        return Err(format!(
            "Stretch payload mismatch: got {}, expected {}",
            bytes.len(),
            expected_bytes
        ));
    }

    LATEST_STRETCH_JOB_ID.store(job_id, Ordering::SeqCst);

    let mut channels = Vec::with_capacity(ch_count);
    let mut offset = 24usize;
    for _ in 0..ch_count {
        let mut ch = Vec::with_capacity(frames);
        for _ in 0..frames {
            let v = f32::from_le_bytes([
                bytes[offset],
                bytes[offset + 1],
                bytes[offset + 2],
                bytes[offset + 3],
            ]);
            ch.push(v);
            offset += 4;
        }
        channels.push(ch);
    }

    let processed = tauri::async_runtime::spawn_blocking(move || {
        process_backing_pitch_tempo(&channels, tempo_rate, pitch_semitones, &|| {
            LATEST_STRETCH_JOB_ID.load(Ordering::Relaxed) != job_id
        })
    })
    .await
    .map_err(|e| e.to_string())??;

    let out_ch = processed.len();
    let out_frames = processed.first().map(|c| c.len()).unwrap_or(0);
    let mut out_bytes = Vec::with_capacity(12 + out_ch * out_frames * 4);
    out_bytes.extend_from_slice(&(out_ch as u32).to_le_bytes());
    out_bytes.extend_from_slice(&(out_frames as u32).to_le_bytes());
    out_bytes.extend_from_slice(&job_id.to_le_bytes());
    for ch in processed {
        for sample in ch {
            out_bytes.extend_from_slice(&sample.to_le_bytes());
        }
    }
    Ok(tauri::ipc::Response::new(out_bytes))
}

#[tauri::command]
fn audio_list_input_devices(
    engine: State<'_, WasapiEngine>,
) -> Result<Vec<AudioDeviceEntry>, String> {
    engine.list_input_devices()
}

#[tauri::command]
fn audio_list_output_devices(
    engine: State<'_, WasapiEngine>,
) -> Result<Vec<AudioDeviceEntry>, String> {
    engine.list_output_devices()
}

#[tauri::command]
fn audio_start_capture(
    engine: State<'_, WasapiEngine>,
    device_name: Option<String>,
) -> Result<u32, String> {
    engine.start_capture(device_name)
}

#[tauri::command]
fn audio_stop_capture(engine: State<'_, WasapiEngine>) {
    engine.stop_capture();
}

#[tauri::command]
fn audio_start_recording(engine: State<'_, WasapiEngine>) -> Result<(), String> {
    engine.start_recording()
}

#[tauri::command]
fn audio_stop_recording(engine: State<'_, WasapiEngine>) -> Result<RecordedPcmPayload, String> {
    engine.stop_recording()
}

#[tauri::command]
fn audio_poll_meter_frame(engine: State<'_, WasapiEngine>) -> NativeMeterFrame {
    engine.poll_meter_frame()
}

#[tauri::command]
fn audio_play_test_tone(engine: State<'_, WasapiEngine>) -> Result<(), String> {
    engine.play_test_tone()
}

#[tauri::command]
fn audio_set_input_channel_mode(engine: State<'_, WasapiEngine>, mode: String) {
    engine.set_input_channel_mode(&mode);
}

#[tauri::command]
fn audio_set_buffer_frames(engine: State<'_, WasapiEngine>, frames: u32) {
    engine.set_buffer_frames(frames);
}

#[tauri::command]
fn audio_set_pre_record_enabled(engine: State<'_, WasapiEngine>, enabled: bool) {
    engine.set_pre_record_enabled(enabled);
}

#[tauri::command]
fn audio_set_monitor_enabled(
    engine: State<'_, WasapiEngine>,
    enabled: bool,
) -> Result<(), String> {
    engine.set_monitor_enabled(enabled)
}

#[tauri::command]
fn audio_set_monitor_volume(engine: State<'_, WasapiEngine>, volume: f32) {
    engine.set_monitor_volume(volume);
}

#[tauri::command]
fn audio_set_monitor_output_device(
    engine: State<'_, WasapiEngine>,
    device_name: Option<String>,
) -> Result<bool, String> {
    engine.set_monitor_output_device(device_name)
}

#[tauri::command]
fn audio_set_monitor_fx(
    engine: State<'_, WasapiEngine>,
    eq_enabled: bool,
    reverb_mix: f32,
) {
    engine.set_monitor_fx(eq_enabled, reverb_mix);
}

#[tauri::command]
fn audio_get_stats(engine: State<'_, WasapiEngine>) -> WasapiStatsSnapshot {
    engine.get_stats()
}

#[cfg(target_os = "windows")]
fn run_windows_ocr(png_bytes: &[u8]) -> Result<String, String> {
    use windows::core::{Interface, HSTRING};
    use windows::Globalization::Language;
    use windows::Graphics::Imaging::BitmapDecoder;
    use windows::Media::Ocr::OcrEngine;
    use windows::Storage::Streams::{DataWriter, IOutputStream, InMemoryRandomAccessStream};

    let stream = InMemoryRandomAccessStream::new().map_err(|e| e.to_string())?;
    let out_stream: IOutputStream = stream.cast().map_err(|e| e.to_string())?;
    let writer = DataWriter::CreateDataWriter(&out_stream).map_err(|e| e.to_string())?;
    writer.WriteBytes(png_bytes).map_err(|e| e.to_string())?;
    writer.StoreAsync().map_err(|e| e.to_string())?.get().map_err(|e| e.to_string())?;
    writer.FlushAsync().map_err(|e| e.to_string())?.get().map_err(|e| e.to_string())?;
    let _ = writer.DetachStream();
    stream.Seek(0).map_err(|e| e.to_string())?;

    let decoder = BitmapDecoder::CreateAsync(&stream)
        .map_err(|e| e.to_string())?
        .get()
        .map_err(|e| e.to_string())?;
    let bitmap = decoder
        .GetSoftwareBitmapAsync()
        .map_err(|e| e.to_string())?
        .get()
        .map_err(|e| e.to_string())?;

    let engine = OcrEngine::TryCreateFromUserProfileLanguages().or_else(|_| {
        let lang = Language::CreateLanguage(&HSTRING::from("en-US"))?;
        OcrEngine::TryCreateFromLanguage(&lang)
    }).map_err(|e| e.to_string())?;

    let result = engine
        .RecognizeAsync(&bitmap)
        .map_err(|e| e.to_string())?
        .get()
        .map_err(|e| e.to_string())?;
    let text = result.Text().map_err(|e| e.to_string())?;
    Ok(text.to_string())
}

#[tauri::command]
async fn ocr_header_meta(png_bytes: Vec<u8>) -> Result<Option<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let txt = tauri::async_runtime::spawn_blocking(move || run_windows_ocr(&png_bytes))
            .await
            .map_err(|e| e.to_string())??;
        Ok(Some(txt))
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = png_bytes;
        Ok(None)
    }
}

#[tauri::command]
fn app_log_event(level: String, source: String, message: String) {
    let lvl = if level.trim().is_empty() { "INFO" } else { level.trim() };
    let src = if source.trim().is_empty() { "frontend" } else { source.trim() };
    push_runtime_log(lvl, src, &message);
}

#[tauri::command]
fn collect_diagnostics(
    app: tauri::AppHandle,
    engine: State<'_, WasapiEngine>,
) -> Result<NativeDiagnosticsSnapshot, String> {
    let inputs = engine.list_input_devices().unwrap_or_default();
    let outputs = engine.list_output_devices().unwrap_or_default();
    let recent_logs = runtime_log_buffer()
        .lock()
        .map(|buf| buf.iter().cloned().collect())
        .unwrap_or_default();

    let dir = active_log_dir();
    let last_panic = std::fs::read_to_string(dir.join("panic-last.log"))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    Ok(NativeDiagnosticsSnapshot {
        app_version: app.package_info().version.to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        log_dir: path_to_string(&dir),
        wasapi_inputs: inputs,
        wasapi_outputs: outputs,
        wasapi_stats: engine.get_stats(),
        recent_logs,
        last_panic,
    })
}

#[tauri::command]
async fn save_diagnostics_file(
    app: tauri::AppHandle,
    filename: String,
    content: String,
) -> Result<SaveResult, String> {
    if content.len() > MAX_DIAGNOSTICS_EXPORT_BYTES {
        return Err("Diagnostics payload exceeds 4MB limit".to_string());
    }
    let path = app
        .dialog()
        .file()
        .set_file_name(&filename)
        .add_filter("Diagnostics JSON", &["json"])
        .blocking_save_file();

    let Some(file_path) = path else {
        return Ok(SaveResult {
            saved: false,
            file_path: None,
        });
    };

    let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(&path_buf, content.as_bytes()).map_err(|e| e.to_string())?;
    Ok(SaveResult {
        saved: true,
        file_path: Some(path_to_string(&path_buf)),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    install_panic_hook();
    tauri::Builder::default()
        .setup(|app| {
            if let Ok(dir) = app.path().app_log_dir() {
                let _ = LOG_DIR_PATH.set(dir);
            }
            push_runtime_log(
                "INFO",
                "rust",
                &format!("HarpStudio v{} started", app.package_info().version),
            );
            Ok(())
        })
        .manage(WasapiEngine::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            open_audio_file,
            save_audio_file,
            open_project_file,
            save_project_file,
            open_harppack_file,
            save_harppack_file,
            project_hub_get_config,
            project_hub_set_dir,
            project_hub_pick_dir,
            project_hub_open_dir,
            project_hub_list,
            project_hub_save,
            project_hub_load,
            project_hub_delete,
            project_hub_update_meta,
            window_minimize,
            window_is_maximized,
            window_toggle_maximize,
            window_close,
            dsp_detect_pitch_yin,
            dsp_estimate_noise_profile,
            dsp_estimate_noise_profile_auto,
            dsp_denoise_channel,
            dsp_normalize_lufs,
            dsp_encode_flac,
            dsp_process_backing_pitch_tempo,
            audio_list_input_devices,
            audio_list_output_devices,
            audio_start_capture,
            audio_stop_capture,
            audio_start_recording,
            audio_stop_recording,
            audio_poll_meter_frame,
            audio_play_test_tone,
            audio_set_input_channel_mode,
            audio_set_buffer_frames,
            audio_set_pre_record_enabled,
            audio_set_monitor_enabled,
            audio_set_monitor_volume,
            audio_set_monitor_output_device,
            audio_set_monitor_fx,
            audio_get_stats,
            ocr_header_meta,
            app_log_event,
            collect_diagnostics,
            save_diagnostics_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
