use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const MAX_HUB_PROJECT_BYTES: usize = 512 * 1024 * 1024; // 512 MB

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectHubConfigSnapshot {
    pub root_dir: String,
    pub default_dir: String,
    pub using_fallback: bool,
    pub fallback_reason: Option<String>,
    pub is_custom_dir: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SongProjectSummary {
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub artist: String,
    #[serde(default = "default_harp_type")]
    pub harmonica_type: String,
    #[serde(default = "default_harp_key")]
    pub harmonica_key: String,
    #[serde(default = "default_bpm")]
    pub bpm: f32,
    #[serde(default)]
    pub track_count: u32,
    #[serde(default)]
    pub has_backing: bool,
    #[serde(default)]
    pub has_score: bool,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default = "default_mastery")]
    pub mastery: String,
    #[serde(default)]
    pub file_bytes: u64,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
    #[serde(default)]
    pub discovered_from_disk: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SongMetaPatch {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub tags: Option<Vec<String>>,
    pub mastery: Option<String>,
}

fn default_harp_type() -> String {
    "diatonic10".to_string()
}

fn default_harp_key() -> String {
    "C".to_string()
}

fn default_bpm() -> f32 {
    100.0
}

fn default_mastery() -> String {
    "learning".to_string()
}

pub fn validate_project_id(id: &str) -> Result<(), String> {
    if id.is_empty() || id.len() > 64 {
        return Err("无效的曲目 ID 长度".to_string());
    }
    if !id
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
    {
        return Err("曲目 ID 包含非法字符".to_string());
    }
    Ok(())
}

fn format_system_time_iso(st: SystemTime) -> String {
    let secs = st
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let days = secs.div_euclid(86_400);
    let sod = secs.rem_euclid(86_400);
    let hour = sod / 3600;
    let minute = (sod % 3600) / 60;
    let second = sod % 60;

    // Howard Hinnant civil-from-days 算法
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = y + if m <= 2 { 1 } else { 0 };

    format!("{year:04}-{m:02}-{d:02}T{hour:02}:{minute:02}:{second:02}Z")
}

pub fn probe_dir_writable(dir: &Path) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let probe = dir.join(".harpstudio_write_probe");
    {
        let mut f = File::create(&probe).map_err(|e| e.to_string())?;
        f.write_all(b"ok").map_err(|e| e.to_string())?;
        let _ = f.sync_all();
    }
    let _ = fs::remove_file(&probe);
    Ok(())
}

/// 原子写盘（.tmp -> 备份 .bak -> rename 替换 -> 删除 .bak），兼容 Windows Defender 与 OneDrive 同步场景。
pub fn atomic_write_bytes(target: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let name = target
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "file".to_string());
    let tmp_path = target.with_file_name(format!("{name}.tmp"));
    let bak_path = target.with_file_name(format!("{name}.bak"));

    {
        let mut f = File::create(&tmp_path).map_err(|e| e.to_string())?;
        if let Err(e) = f.write_all(bytes).and_then(|_| f.flush()) {
            drop(f);
            let _ = fs::remove_file(&tmp_path);
            return Err(e.to_string());
        }
        let _ = f.sync_all();
    }

    if target.exists() {
        if bak_path.exists() {
            let _ = fs::remove_file(&bak_path);
        }
        fs::rename(target, &bak_path).map_err(|e| {
            let _ = fs::remove_file(&tmp_path);
            e.to_string()
        })?;
        if let Err(e) = fs::rename(&tmp_path, target) {
            let _ = fs::rename(&bak_path, target);
            let _ = fs::remove_file(&tmp_path);
            return Err(e.to_string());
        }
        let _ = fs::remove_file(&bak_path);
    } else if let Err(e) = fs::rename(&tmp_path, target) {
        let _ = fs::remove_file(&tmp_path);
        return Err(e.to_string());
    }
    Ok(())
}

pub fn resolve_root_dir(
    custom_dir: Option<&Path>,
    default_docs_dir: &Path,
    fallback_app_dir: &Path,
) -> Result<ProjectHubConfigSnapshot, String> {
    let default_str = default_docs_dir.to_string_lossy().to_string();

    if let Some(custom) = custom_dir {
        match probe_dir_writable(custom) {
            Ok(()) => {
                return Ok(ProjectHubConfigSnapshot {
                    root_dir: custom.to_string_lossy().to_string(),
                    default_dir: default_str,
                    using_fallback: false,
                    fallback_reason: None,
                    is_custom_dir: true,
                });
            }
            Err(custom_err) => {
                if probe_dir_writable(default_docs_dir).is_ok() {
                    return Ok(ProjectHubConfigSnapshot {
                        root_dir: default_str.clone(),
                        default_dir: default_str,
                        using_fallback: true,
                        fallback_reason: Some(format!(
                            "自定义目录暂不可写（{custom_err}），已回退至文档默认目录"
                        )),
                        is_custom_dir: false,
                    });
                }
                probe_dir_writable(fallback_app_dir)?;
                return Ok(ProjectHubConfigSnapshot {
                    root_dir: fallback_app_dir.to_string_lossy().to_string(),
                    default_dir: default_str,
                    using_fallback: true,
                    fallback_reason: Some(format!(
                        "自定义与文档目录均暂不可写（{custom_err}），已自动回退至 AppData"
                    )),
                    is_custom_dir: false,
                });
            }
        }
    }

    match probe_dir_writable(default_docs_dir) {
        Ok(()) => Ok(ProjectHubConfigSnapshot {
            root_dir: default_str.clone(),
            default_dir: default_str,
            using_fallback: false,
            fallback_reason: None,
            is_custom_dir: false,
        }),
        Err(docs_err) => {
            probe_dir_writable(fallback_app_dir)?;
            Ok(ProjectHubConfigSnapshot {
                root_dir: fallback_app_dir.to_string_lossy().to_string(),
                default_dir: default_str,
                using_fallback: true,
                fallback_reason: Some(format!(
                    "文档目录暂不可写（可能被受控文件夹访问拦截：{docs_err}），已自动切换至 AppData 安全目录"
                )),
                is_custom_dir: false,
            })
        }
    }
}

fn read_index(root_dir: &Path) -> Vec<SongProjectSummary> {
    let idx_path = root_dir.join("index.json");
    let Ok(bytes) = fs::read(&idx_path) else {
        return Vec::new();
    };
    serde_json::from_slice::<Vec<SongProjectSummary>>(&bytes).unwrap_or_default()
}

fn write_index(root_dir: &Path, items: &[SongProjectSummary]) -> Result<(), String> {
    let idx_path = root_dir.join("index.json");
    let json = serde_json::to_vec_pretty(items).map_err(|e| e.to_string())?;
    atomic_write_bytes(&idx_path, &json)
}

pub fn reconcile_and_list_projects(root_dir: &Path) -> Result<Vec<SongProjectSummary>, String> {
    fs::create_dir_all(root_dir).map_err(|e| e.to_string())?;
    let mut disk_files: HashMap<String, (u64, String)> = HashMap::new();

    for entry in fs::read_dir(root_dir).map_err(|e| e.to_string())? {
        let Ok(ent) = entry else { continue };
        let path: PathBuf = ent.path();
        if !path.is_file() {
            continue;
        }
        if path.extension().and_then(|e| e.to_str()) != Some("harpproj") {
            continue;
        }
        let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
            continue;
        };
        if validate_project_id(stem).is_err() {
            continue;
        }
        let Ok(meta) = ent.metadata() else { continue };
        let modified = meta
            .modified()
            .map(format_system_time_iso)
            .unwrap_or_else(|_| format_system_time_iso(SystemTime::now()));
        disk_files.insert(stem.to_string(), (meta.len(), modified));
    }

    let existing = read_index(root_dir);
    let mut seen: HashSet<String> = HashSet::new();
    let mut result: Vec<SongProjectSummary> = Vec::new();

    for mut item in existing {
        if let Some((size, _)) = disk_files.get(&item.id) {
            if seen.insert(item.id.clone()) {
                item.file_bytes = *size;
                item.discovered_from_disk = false;
                result.push(item);
            }
        }
    }

    for (id, (size, modified)) in disk_files {
        if seen.contains(&id) {
            continue;
        }
        result.push(SongProjectSummary {
            id: id.clone(),
            title: id,
            artist: String::new(),
            harmonica_type: default_harp_type(),
            harmonica_key: default_harp_key(),
            bpm: default_bpm(),
            track_count: 0,
            has_backing: false,
            has_score: false,
            tags: Vec::new(),
            mastery: default_mastery(),
            file_bytes: size,
            created_at: modified.clone(),
            updated_at: modified,
            discovered_from_disk: true,
        });
    }

    result.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
    let _ = write_index(root_dir, &result);
    Ok(result)
}

pub fn save_project_entry(
    root_dir: &Path,
    mut summary: SongProjectSummary,
    project_bytes: &[u8],
) -> Result<SongProjectSummary, String> {
    validate_project_id(&summary.id)?;
    if project_bytes.len() > MAX_HUB_PROJECT_BYTES {
        return Err("工程体积超过 512 MB 上限".to_string());
    }
    fs::create_dir_all(root_dir).map_err(|e| e.to_string())?;
    let target = root_dir.join(format!("{}.harpproj", summary.id));
    atomic_write_bytes(&target, project_bytes)?;

    let now = format_system_time_iso(SystemTime::now());
    if summary.created_at.is_empty() {
        summary.created_at = now.clone();
    }
    summary.updated_at = now;
    summary.file_bytes = project_bytes.len() as u64;
    summary.discovered_from_disk = false;

    let mut items = read_index(root_dir);
    items.retain(|it| it.id != summary.id);
    items.insert(0, summary.clone());
    write_index(root_dir, &items)?;
    Ok(summary)
}

pub fn load_project_bytes(root_dir: &Path, id: &str) -> Result<Vec<u8>, String> {
    validate_project_id(id)?;
    let target = root_dir.join(format!("{id}.harpproj"));
    let meta = fs::metadata(&target).map_err(|e| format!("读取工程失败：{e}"))?;
    if meta.len() > MAX_HUB_PROJECT_BYTES as u64 {
        return Err("工程文件超出 512 MB 读取上限".to_string());
    }
    fs::read(&target).map_err(|e| format!("读取工程失败：{e}"))
}

pub fn delete_project_entry(root_dir: &Path, id: &str) -> Result<bool, String> {
    validate_project_id(id)?;
    let target = root_dir.join(format!("{id}.harpproj"));
    let existed = target.exists();
    if existed {
        fs::remove_file(&target).map_err(|e| e.to_string())?;
    }
    let mut items = read_index(root_dir);
    let before = items.len();
    items.retain(|it| it.id != id);
    let removed_index = items.len() != before;
    if removed_index {
        write_index(root_dir, &items)?;
    }
    Ok(existed || removed_index)
}

pub fn update_project_meta_entry(
    root_dir: &Path,
    id: &str,
    patch: SongMetaPatch,
) -> Result<Option<SongProjectSummary>, String> {
    validate_project_id(id)?;
    let mut items = read_index(root_dir);
    let mut updated_item: Option<SongProjectSummary> = None;
    for it in &mut items {
        if it.id == id {
            if let Some(title) = patch.title.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                it.title = title.to_string();
            }
            if let Some(artist) = patch.artist.as_ref() {
                it.artist = artist.trim().to_string();
            }
            if let Some(tags) = patch.tags.as_ref() {
                it.tags = tags.iter().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect();
            }
            if let Some(mastery) = patch.mastery.as_ref() {
                if matches!(mastery.as_str(), "learning" | "practicing" | "mastered") {
                    it.mastery = mastery.clone();
                }
            }
            it.updated_at = format_system_time_iso(SystemTime::now());
            updated_item = Some(it.clone());
            break;
        }
    }
    if updated_item.is_some() {
        write_index(root_dir, &items)?;
    }
    Ok(updated_item)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_hub_dir(suffix: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let dir = std::env::temp_dir().join(format!("harpstudio_hub_{suffix}_{nanos}"));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("create temp test dir");
        dir
    }

    fn make_summary(id: &str, title: &str) -> SongProjectSummary {
        SongProjectSummary {
            id: id.to_string(),
            title: title.to_string(),
            artist: "Demo".to_string(),
            harmonica_type: "diatonic10".to_string(),
            harmonica_key: "C".to_string(),
            bpm: 100.0,
            track_count: 1,
            has_backing: true,
            has_score: true,
            tags: vec!["民谣".to_string()],
            mastery: "practicing".to_string(),
            file_bytes: 0,
            created_at: String::new(),
            updated_at: String::new(),
            discovered_from_disk: false,
        }
    }

    #[test]
    fn validates_project_ids_strictly() {
        assert!(validate_project_id("song_01-blues").is_ok());
        assert!(validate_project_id("").is_err());
        assert!(validate_project_id("../evil").is_err());
        assert!(validate_project_id("dir/song").is_err());
        assert!(validate_project_id("dir\\song").is_err());
        assert!(validate_project_id("bad id with spaces").is_err());
    }

    #[test]
    fn atomic_write_overwrites_existing_cleanly() {
        let dir = temp_hub_dir("atomic");
        let file = dir.join("song_a.harpproj");
        atomic_write_bytes(&file, b"v1-bytes").expect("write v1");
        atomic_write_bytes(&file, b"v2-bytes-longer").expect("overwrite v2");
        assert_eq!(fs::read(&file).expect("read"), b"v2-bytes-longer");
        assert!(!dir.join("song_a.harpproj.tmp").exists());
        assert!(!dir.join("song_a.harpproj.bak").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn reconcile_discovers_external_and_prunes_deleted() {
        let dir = temp_hub_dir("reconcile");
        save_project_entry(&dir, make_summary("song_keep", "Keep Me"), b"keep").unwrap();
        save_project_entry(&dir, make_summary("song_drop", "Drop Me"), b"drop").unwrap();

        // 模拟用户在资源管理器删除一个文件并手动拷入一个新文件
        fs::remove_file(dir.join("song_drop.harpproj")).unwrap();
        fs::write(dir.join("song_external.harpproj"), b"external-payload").unwrap();

        let listed = reconcile_and_list_projects(&dir).unwrap();
        let ids: Vec<&str> = listed.iter().map(|s| s.id.as_str()).collect();
        assert!(ids.contains(&"song_keep"));
        assert!(!ids.contains(&"song_drop"));
        let ext = listed.iter().find(|s| s.id == "song_external").unwrap();
        assert!(ext.discovered_from_disk);
        assert_eq!(ext.file_bytes, 16);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn update_meta_patches_index_without_touching_payload() {
        let dir = temp_hub_dir("patch");
        save_project_entry(&dir, make_summary("song_meta", "Old Title"), b"binary-blob").unwrap();

        let patched = update_project_meta_entry(
            &dir,
            "song_meta",
            SongMetaPatch {
                title: Some("New Title".to_string()),
                artist: None,
                tags: Some(vec!["已定稿".to_string()]),
                mastery: Some("mastered".to_string()),
            },
        )
        .unwrap()
        .expect("updated");

        assert_eq!(patched.title, "New Title");
        assert_eq!(patched.mastery, "mastered");
        assert_eq!(patched.tags, vec!["已定稿".to_string()]);
        assert_eq!(load_project_bytes(&dir, "song_meta").unwrap(), b"binary-blob");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn atomic_write_leaves_no_tmp_or_bak_on_success() {
        let dir = temp_hub_dir("atomic_clean");
        fs::create_dir_all(&dir).unwrap();
        let target = dir.join("export.wav");
        atomic_write_bytes(&target, b"first").unwrap();
        atomic_write_bytes(&target, b"second").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"second");
        assert!(!dir.join("export.wav.tmp").exists());
        assert!(!dir.join("export.wav.bak").exists());
        let _ = fs::remove_dir_all(&dir);
    }
}
