mod audio;
mod dsp;

use audio::engine::{AudioDeviceEntry, NativeMeterFrame, RecordedPcmPayload, WasapiEngine};
use dsp::denoise::{
    apply_spectral_noise_reduction, estimate_noise_profile, estimate_noise_profile_auto,
};
use dsp::flac_enc::encode_flac;
use dsp::loudness::{normalize_audio_channels_to_lufs, LoudnessNormalizeResult};
use dsp::pitch_yin::{detect_pitch_yin, YinResult};
use serde::Serialize;
use std::path::Path;
use tauri::{Manager, State};
use tauri_plugin_dialog::DialogExt;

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
    let is_webm = format.as_deref() == Some("webm") || default_name.ends_with(".webm");
    let is_mp3 = format.as_deref() == Some("mp3") || default_name.ends_with(".mp3");
    let is_flac = format.as_deref() == Some("flac") || default_name.ends_with(".flac");
    let title = if is_webm {
        "导出成品视频"
    } else {
        "导出成品音频"
    };
    let (filter_name, ext) = if is_webm {
        ("WebM 高清视频 (720p)", "webm")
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(WasapiEngine::default())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            open_audio_file,
            save_audio_file,
            open_project_file,
            save_project_file,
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
            ocr_header_meta,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
