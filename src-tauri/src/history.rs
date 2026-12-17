//! Capture history in the app data folder.
//!
//! The UI paints over redacted regions before sending an image here, so detected secrets are
//! never stored. Files are readable only by the current user.

use crate::{data_url_to_bytes, read_image_doc, EditorPayload};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use chrono::Local;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

const MAX_ENTRIES: usize = 30;
const IMAGE: &str = "image.png";
const THUMBNAIL: &str = "thumb.jpg";
const META: &str = "meta.json";

/// Keeps a delete from interleaving with a save of the same entry.
static LOCK: Mutex<()> = Mutex::new(());

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryMeta {
    title: String,
    annotations: serde_json::Value,
    instruction: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryItem {
    id: String,
    title: String,
    preview_data_url: String,
    created_ms: i64,
}

fn root(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    Ok(dir.join("history"))
}

/// IDs are creation timestamps in milliseconds, so anything but digits is rejected. This also
/// keeps an ID from escaping the history folder.
fn entry_dir(root: &Path, id: &str) -> Result<PathBuf, String> {
    if id.is_empty() || id.len() > 20 || !id.bytes().all(|b| b.is_ascii_digit()) {
        return Err("Invalid history id".into());
    }
    Ok(root.join(id))
}

fn create_private_dir(path: &Path) -> Result<(), String> {
    let mut builder = fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(path).map_err(|e| e.to_string())
}

/// Writes to a temporary file first, so a crash cannot leave a half-written entry.
fn write_private(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let tmp = path.with_extension("tmp");
    let mut options = fs::OpenOptions::new();
    options.write(true).create(true).truncate(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    options
        .open(&tmp)
        .and_then(|mut file| file.write_all(bytes))
        .and_then(|()| fs::rename(&tmp, path))
        .map_err(|e| e.to_string())
}

fn write_entry(
    dir: &Path,
    image: Option<String>,
    thumbnail: &str,
    meta: &HistoryMeta,
) -> Result<(), String> {
    if let Some(image) = image {
        write_private(&dir.join(IMAGE), &data_url_to_bytes(&image)?)?;
    }
    write_private(&dir.join(THUMBNAIL), &data_url_to_bytes(thumbnail)?)?;
    let json = serde_json::to_vec(meta).map_err(|e| e.to_string())?;
    write_private(&dir.join(META), &json)
}

/// Entry IDs, newest first.
fn list_ids(root: &Path) -> Vec<String> {
    let mut ids: Vec<String> = fs::read_dir(root)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|entry| entry.file_name().into_string().ok())
        .filter(|id| entry_dir(root, id).is_ok())
        .collect();
    ids.sort_by_key(|id| std::cmp::Reverse(id.parse::<u64>().unwrap_or(0)));
    ids
}

fn prune(root: &Path) {
    for id in list_ids(root).into_iter().skip(MAX_ENTRIES) {
        let _ = fs::remove_dir_all(root.join(id));
    }
}

#[tauri::command(async)]
pub fn history_create(
    app: AppHandle,
    image: String,
    thumbnail: String,
    meta: HistoryMeta,
) -> Result<String, String> {
    let _guard = LOCK.lock().unwrap();
    let root = root(&app)?;
    create_private_dir(&root)?;
    let mut stamp = Local::now().timestamp_millis();
    while root.join(stamp.to_string()).exists() {
        stamp += 1;
    }
    let id = stamp.to_string();
    let dir = entry_dir(&root, &id)?;
    create_private_dir(&dir)?;
    if let Err(err) = write_entry(&dir, Some(image), &thumbnail, &meta) {
        let _ = fs::remove_dir_all(&dir);
        return Err(err);
    }
    prune(&root);
    Ok(id)
}

/// Fails if the entry was deleted, so a late save cannot bring back a discarded capture.
#[tauri::command(async)]
pub fn history_update(
    app: AppHandle,
    id: String,
    image: Option<String>,
    thumbnail: String,
    meta: HistoryMeta,
) -> Result<(), String> {
    let _guard = LOCK.lock().unwrap();
    let dir = entry_dir(&root(&app)?, &id)?;
    if !dir.is_dir() {
        return Err("This capture was deleted".into());
    }
    write_entry(&dir, image, &thumbnail, &meta)
}

#[tauri::command(async)]
pub fn history_list(app: AppHandle) -> Result<Vec<HistoryItem>, String> {
    let root = root(&app)?;
    let items = list_ids(&root)
        .into_iter()
        .filter_map(|id| {
            let dir = root.join(&id);
            let meta: HistoryMeta = serde_json::from_slice(&fs::read(dir.join(META)).ok()?).ok()?;
            let thumbnail = fs::read(dir.join(THUMBNAIL)).ok()?;
            Some(HistoryItem {
                created_ms: id.parse().ok()?,
                title: meta.title,
                preview_data_url: format!("data:image/jpeg;base64,{}", BASE64.encode(thumbnail)),
                id,
            })
        })
        .collect();
    Ok(items)
}

#[tauri::command(async)]
pub fn history_open(app: AppHandle, id: String) -> Result<EditorPayload, String> {
    let dir = entry_dir(&root(&app)?, &id)?;
    let mut doc = read_image_doc(&dir.join(IMAGE)).ok_or("Could not open that capture")?;
    let json = fs::read(dir.join(META)).map_err(|e| e.to_string())?;
    let meta: HistoryMeta = serde_json::from_slice(&json).map_err(|e| e.to_string())?;
    doc.source_label = Some(meta.title);
    doc.source_path = None;
    Ok(EditorPayload {
        doc,
        annotations: meta.annotations,
        instruction: meta.instruction,
        history_id: Some(id),
        scanned: true,
        before: None,
    })
}

#[tauri::command(async)]
pub fn history_delete(app: AppHandle, id: String) -> Result<(), String> {
    let _guard = LOCK.lock().unwrap();
    let dir = entry_dir(&root(&app)?, &id)?;
    if dir.exists() {
        fs::remove_dir_all(dir).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command(async)]
pub fn history_clear(app: AppHandle) -> Result<(), String> {
    let _guard = LOCK.lock().unwrap();
    let root = root(&app)?;
    if root.exists() {
        fs::remove_dir_all(root).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_ids_that_could_leave_the_folder() {
        for id in ["", "..", "../1", "1/2", "/etc", "12a", "123456789012345678901"] {
            assert!(entry_dir(Path::new("/h"), id).is_err(), "{id}");
        }
        assert!(entry_dir(Path::new("/h"), "1766000000000").is_ok());
    }

    #[cfg(unix)]
    #[test]
    fn stores_private_files_and_prunes_the_oldest() {
        use std::os::unix::fs::PermissionsExt;
        let root = std::env::temp_dir().join(format!("pinsnap-test-{}", std::process::id()));
        for i in 0..MAX_ENTRIES + 2 {
            let dir = root.join((1000 + i).to_string());
            create_private_dir(&dir).unwrap();
            write_private(&dir.join(META), b"{}").unwrap();
        }
        let mode = |p: &Path| fs::metadata(p).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode(&root.join("1005")), 0o700);
        assert_eq!(mode(&root.join("1005").join(META)), 0o600);

        prune(&root);
        let ids = list_ids(&root);
        assert_eq!(ids.len(), MAX_ENTRIES);
        assert_eq!(ids.last().unwrap(), "1002");
        fs::remove_dir_all(&root).unwrap();
    }
}
