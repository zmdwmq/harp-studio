use crate::projects::{
    atomic_write_bytes, delete_project_entry, load_project_bytes, reconcile_and_list_projects,
    resolve_root_dir, save_project_entry, update_project_meta_entry, ProjectHubConfigSnapshot,
    SongMetaPatch, SongProjectSummary,
};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedFilePayload {
    pub name: String,
    pub path: String,
    pub data: Vec<u8>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    pub saved: bool,
    pub file_path: Option<String>,
}

pub(crate) fn path_to_string(p: &Path) -> String {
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
pub async fn open_audio_file(app: tauri::AppHandle) -> Result<Option<OpenedFilePayload>, String> {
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
pub async fn save_audio_file(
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
    atomic_write_blocking(path_buf.clone(), data).await?;
    Ok(SaveResult {
        saved: true,
        file_path: Some(path_to_string(&path_buf)),
    })
}

async fn atomic_write_blocking(path_buf: PathBuf, data: Vec<u8>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || atomic_write_bytes(&path_buf, &data))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn open_project_file(app: tauri::AppHandle) -> Result<Option<OpenedFilePayload>, String> {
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
pub async fn save_project_file(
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
    atomic_write_blocking(path_buf.clone(), data).await?;
    Ok(SaveResult {
        saved: true,
        file_path: Some(path_to_string(&path_buf)),
    })
}

#[tauri::command]
pub async fn open_harppack_file(app: tauri::AppHandle) -> Result<Option<OpenedFilePayload>, String> {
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
pub async fn save_harppack_file(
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
    atomic_write_blocking(path_buf.clone(), data).await?;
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
pub fn project_hub_get_config(app: tauri::AppHandle) -> Result<ProjectHubConfigSnapshot, String> {
    resolve_hub_config_for_app(&app)
}

#[tauri::command]
pub fn project_hub_set_dir(
    app: tauri::AppHandle,
    custom_dir: Option<String>,
) -> Result<ProjectHubConfigSnapshot, String> {
    write_custom_hub_dir(&app, custom_dir.as_deref())?;
    resolve_hub_config_for_app(&app)
}

#[tauri::command]
pub async fn project_hub_pick_dir(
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
pub fn project_hub_open_dir(app: tauri::AppHandle) -> Result<(), String> {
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
pub fn project_hub_list(app: tauri::AppHandle) -> Result<Vec<SongProjectSummary>, String> {
    let cfg = resolve_hub_config_for_app(&app)?;
    reconcile_and_list_projects(Path::new(&cfg.root_dir))
}

#[tauri::command]
pub async fn project_hub_save(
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
pub async fn project_hub_load(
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
pub fn project_hub_delete(app: tauri::AppHandle, id: String) -> Result<bool, String> {
    let cfg = resolve_hub_config_for_app(&app)?;
    delete_project_entry(Path::new(&cfg.root_dir), &id)
}

#[tauri::command]
pub fn project_hub_update_meta(
    app: tauri::AppHandle,
    id: String,
    patch: SongMetaPatch,
) -> Result<Option<SongProjectSummary>, String> {
    let cfg = resolve_hub_config_for_app(&app)?;
    update_project_meta_entry(Path::new(&cfg.root_dir), &id, patch)
}
