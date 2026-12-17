mod history;
#[cfg(target_os = "macos")]
mod macos;

use arboard::{Clipboard, ImageData};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use chrono::Local;
use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::borrow::Cow;
use std::collections::HashSet;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, UNIX_EPOCH};
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_autostart::ManagerExt as AutostartExt;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

const IMAGE_PATH_PLACEHOLDER: &str = "{{PINSNAP_IMAGE_PATH}}";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub hotkey: String,
    pub watch_screenshots: bool,
    pub screenshot_folder: String,
    pub default_prompt_format: String,
    pub theme: String,
    pub save_folder: String,
    pub max_saved_exports: usize,
    pub open_at_login: bool,
    pub recapture_hotkey: String,
    pub auto_redact: bool,
    pub keep_history: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageDocument {
    pub data_url: String,
    pub width: u32,
    pub height: u32,
    pub source_label: Option<String>,
    pub source_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageStats {
    pub count: usize,
    pub total_bytes: u64,
}

/// Everything the editor needs to open an image.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EditorPayload {
    pub doc: ImageDocument,
    pub annotations: serde_json::Value,
    pub instruction: String,
    pub history_id: Option<String>,
    /// True when the image was already checked for secrets
    pub scanned: bool,
    /// The earlier shot of the same area, for a before/after comparison
    pub before: Option<ImageDocument>,
}

impl EditorPayload {
    fn new(doc: ImageDocument) -> Self {
        Self {
            doc,
            annotations: serde_json::json!([]),
            instruction: String::new(),
            history_id: None,
            scanned: false,
            before: None,
        }
    }
}

/// A freshly captured image waiting in the floating quick bar.
struct QuickCapture {
    window_label: String,
    doc: ImageDocument,
}

/// The last region captured, kept in memory only.
struct CaptureArea {
    /// x, y, width, height in global screen points
    rect: (i32, i32, i32, i32),
    doc: ImageDocument,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToastPayload {
    pub file_path: String,
    pub file_name: String,
    pub preview_data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    pub ok: bool,
    pub file_path: Option<String>,
    pub canceled: Option<bool>,
    pub error: Option<String>,
    pub final_prompt: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OcrRawResult {
    pub ok: bool,
    pub raw: Option<String>,
    pub is_json: bool,
    pub error: Option<String>,
}

struct AppState {
    settings: Mutex<AppSettings>,
    watcher: Mutex<Option<RecommendedWatcher>>,
    seen_files: Mutex<HashSet<String>>,
    pending_editor: Mutex<Option<EditorPayload>>,
    quick_capture: Mutex<Option<QuickCapture>>,
    last_area: Mutex<Option<CaptureArea>>,
    /// The app to hand focus back to when the quick bar closes
    previous_app: Mutex<Option<i32>>,
}

fn expand_home(input: &str) -> PathBuf {
    if input == "~" {
        return dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    }
    if let Some(rest) = input.strip_prefix("~/").or_else(|| input.strip_prefix("~\\")) {
        return dirs::home_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .join(rest);
    }
    PathBuf::from(input)
}

fn detect_default_screenshot_folder() -> String {
    #[cfg(target_os = "macos")]
    {
        if let Ok(out) = Command::new("defaults")
            .args(["read", "com.apple.screencapture", "location"])
            .output()
        {
            if out.status.success() {
                let raw = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if !raw.is_empty() {
                    let expanded = expand_home(&raw);
                    if expanded.exists() {
                        return expanded.to_string_lossy().to_string();
                    }
                }
            }
        }
        return dirs::home_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .join("Desktop")
            .to_string_lossy()
            .to_string();
    }

    #[cfg(target_os = "windows")]
    {
        let pics = dirs::picture_dir().unwrap_or_else(|| {
            dirs::home_dir()
                .unwrap_or_else(|| PathBuf::from("."))
                .join("Pictures")
        });
        let ss = pics.join("Screenshots");
        if ss.exists() {
            return ss.to_string_lossy().to_string();
        }
        return pics.to_string_lossy().to_string();
    }

    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        dirs::picture_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .to_string_lossy()
            .to_string()
    }
}

fn default_settings() -> AppSettings {
    let save_folder = dirs::picture_dir()
        .unwrap_or_else(|| {
            dirs::home_dir()
                .unwrap_or_else(|| PathBuf::from("."))
                .join("Pictures")
        })
        .join("PinSnap")
        .to_string_lossy()
        .to_string();

    AppSettings {
        hotkey: "Alt+Shift+2".to_string(),
        watch_screenshots: true,
        screenshot_folder: detect_default_screenshot_folder(),
        default_prompt_format: "agent".to_string(),
        theme: "system".to_string(),
        save_folder,
        max_saved_exports: 30,
        open_at_login: false,
        recapture_hotkey: "Alt+Shift+R".to_string(),
        auto_redact: true,
        keep_history: true,
    }
}

fn settings_file_path(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir())
        .join("settings.json")
}

fn load_settings_from_disk(app: &AppHandle) -> AppSettings {
    let defaults = default_settings();
    let path = settings_file_path(app);
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(&content) {
            if let Ok(mut def_val) = serde_json::to_value(&defaults) {
                if let (Some(def_obj), Some(parsed_obj)) =
                    (def_val.as_object_mut(), parsed.as_object())
                {
                    for (k, v) in parsed_obj {
                        def_obj.insert(k.clone(), v.clone());
                    }
                }
                if let Ok(merged) = serde_json::from_value::<AppSettings>(def_val) {
                    return merged;
                }
            }
        }
    }
    defaults
}

fn persist_settings(app: &AppHandle, settings: &AppSettings) {
    let path = settings_file_path(app);
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(settings) {
        let _ = fs::write(path, json);
    }
}

fn is_managed_export_name(name: &str) -> bool {
    let lower = name.to_lowercase();
    lower.starts_with("pinsnap-") && lower.ends_with(".png")
}

fn is_watchable_screenshot(path: &Path, save_folder: &str) -> bool {
    let Some(base) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    if base.starts_with('.')
        || base.starts_with('~')
        || base.ends_with(".tmp")
        || base.ends_with(".part")
        || base.ends_with(".crdownload")
    {
        return false;
    }
    let lower = base.to_lowercase();
    if lower.starts_with("pinsnap-") {
        return false;
    }
    if !save_folder.is_empty() {
        let norm_save = save_folder.replace('\\', "/").trim_end_matches('/').to_lowercase();
        let norm_path = path.to_string_lossy().replace('\\', "/").to_lowercase();
        if norm_path.starts_with(&format!("{}/", norm_save)) || norm_path == norm_save {
            return false;
        }
    }
    matches!(
        path.extension().and_then(|e| e.to_str()).map(|s| s.to_lowercase()).as_deref(),
        Some("png") | Some("jpg") | Some("jpeg") | Some("webp")
    )
}

fn list_managed_exports(save_folder: &str) -> Vec<(String, PathBuf, u64, u64)> {
    let dir = Path::new(save_folder);
    if !dir.exists() {
        return Vec::new();
    }
    let mut items = Vec::new();
    if let Ok(read_dir) = fs::read_dir(dir) {
        for entry in read_dir.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let Some(name) = path.file_name().and_then(|n| n.to_str()).map(|s| s.to_string()) else {
                continue;
            };
            if !is_managed_export_name(&name) {
                continue;
            }
            if let Ok(meta) = entry.metadata() {
                let mtime = meta
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_millis() as u64)
                    .unwrap_or(0);
                items.push((name, path, mtime, meta.len()));
            }
        }
    }
    items.sort_by(|a, b| b.2.cmp(&a.2).then_with(|| b.0.cmp(&a.0)));
    items
}

fn prune_saved_exports(settings: &AppSettings) {
    if settings.max_saved_exports == 0 {
        return;
    }
    let items = list_managed_exports(&settings.save_folder);
    if items.len() <= settings.max_saved_exports {
        return;
    }
    for (_, path, _, _) in items.into_iter().skip(settings.max_saved_exports) {
        let _ = fs::remove_file(path);
    }
}

fn data_url_to_bytes(data_url: &str) -> Result<Vec<u8>, String> {
    let b64 = data_url
        .split_once(",")
        .map(|(_, right)| right)
        .unwrap_or(data_url);
    BASE64.decode(b64).map_err(|e| e.to_string())
}

fn png_dimensions(bytes: &[u8]) -> Option<(u32, u32)> {
    // PNG signature (8 bytes) + IHDR length (4) + "IHDR" (4) + width (4) + height (4)
    if bytes.len() >= 24 && &bytes[0..8] == b"\x89PNG\r\n\x1a\n" {
        let w = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
        let h = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]);
        return Some((w, h));
    }
    None
}

fn read_image_doc(path: &Path) -> Option<ImageDocument> {
    let bytes = fs::read(path).ok()?;
    if bytes.is_empty() {
        return None;
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("png")
        .to_lowercase();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        _ => "image/png",
    };
    let (width, height) = png_dimensions(&bytes).unwrap_or((1280, 800));
    let data_url = format!("data:{};base64,{}", mime, BASE64.encode(&bytes));
    let label = path
        .file_name()
        .and_then(|n| n.to_str())
        .map(|s| s.to_string());

    Some(ImageDocument {
        data_url,
        width,
        height,
        source_label: label,
        source_path: Some(path.to_string_lossy().to_string()),
    })
}

fn show_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

fn open_editor(app: &AppHandle, payload: EditorPayload) {
    *app.state::<AppState>().pending_editor.lock().unwrap() = Some(payload);
    show_main_window(app);
    // Brief yield so macOS WKWebView wakes from hidden state before event delivery
    std::thread::sleep(Duration::from_millis(80));
    let _ = app.emit("pinsnap:capture-ready", ());
}

fn report_capture_error(app: &AppHandle, error: &str) {
    show_main_window(app);
    std::thread::sleep(Duration::from_millis(80));
    let _ = app.emit("pinsnap:capture-error", error);
}

#[cfg(target_os = "macos")]
fn trigger_capture(app: AppHandle) {
    std::thread::spawn(move || {
        // Without this check macOS still shows the crosshair, then discards the capture.
        if !macos::ensure_screen_access() {
            report_capture_error(&app, "screen-recording-permission");
            return;
        }

        let state = app.state::<AppState>();
        let main_win = app.get_webview_window("main");
        // Capturing from inside PinSnap goes straight to the editor; otherwise show the quick bar.
        let from_editor = main_win
            .as_ref()
            .is_some_and(|w| w.is_visible().unwrap_or(false) && w.is_focused().unwrap_or(false));
        retire_quick_bars(&app);
        if from_editor {
            if let Some(w) = &main_win {
                let _ = w.hide();
            }
        } else {
            *state.previous_app.lock().unwrap() = macos::frontmost_app();
        }
        std::thread::sleep(Duration::from_millis(120));

        match macos::capture_interactive() {
            Ok(Some(capture)) => {
                *state.last_area.lock().unwrap() = capture.rect.map(|rect| CaptureArea {
                    rect,
                    doc: capture.doc.clone(),
                });
                if from_editor {
                    open_editor(&app, EditorPayload::new(capture.doc));
                } else {
                    show_quick_bar(&app, capture.doc);
                }
            }
            // Cancelled with Esc
            Ok(None) => {
                if from_editor {
                    show_main_window(&app);
                }
            }
            Err(err) => report_capture_error(&app, &err),
        }
    });
}

#[cfg(target_os = "windows")]
fn trigger_capture(app: AppHandle) {
    // Snipping Tool puts the image on the clipboard, ready to paste into PinSnap
    show_main_window(&app);
    let _ = Command::new("cmd")
        .args(["/C", "start", "ms-screenclip:"])
        .spawn();
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn trigger_capture(app: AppHandle) {
    show_main_window(&app);
}

/// Captures the last area again and opens it next to the previous shot.
#[cfg(target_os = "macos")]
fn trigger_recapture(app: AppHandle) {
    std::thread::spawn(move || {
        if !macos::ensure_screen_access() {
            report_capture_error(&app, "screen-recording-permission");
            return;
        }
        let state = app.state::<AppState>();
        let Some(area) = state.last_area.lock().unwrap().take() else {
            report_capture_error(&app, "no-capture-area");
            return;
        };

        let main_win = app.get_webview_window("main");
        let was_visible = main_win
            .as_ref()
            .is_some_and(|w| w.is_visible().unwrap_or(false));
        retire_quick_bars(&app);
        if was_visible {
            if let Some(w) = &main_win {
                let _ = w.hide();
            }
        }
        std::thread::sleep(Duration::from_millis(200));

        match macos::capture_rect(area.rect) {
            Ok(doc) => {
                let mut payload = EditorPayload::new(doc.clone());
                payload.before = Some(area.doc);
                *state.last_area.lock().unwrap() = Some(CaptureArea {
                    rect: area.rect,
                    doc,
                });
                open_editor(&app, payload);
            }
            Err(err) => {
                *state.last_area.lock().unwrap() = Some(area);
                report_capture_error(&app, &err);
            }
        }
    });
}

#[cfg(not(target_os = "macos"))]
fn trigger_recapture(app: AppHandle) {
    std::thread::spawn(move || report_capture_error(&app, "Re-capture is only available on macOS"));
}

fn register_global_hotkeys(app: &AppHandle, settings: &AppSettings) {
    let app = app.clone();
    let hotkeys = [settings.hotkey.clone(), settings.recapture_hotkey.clone()];
    // Run off the main thread so tauri-plugin-global-shortcut's internal run_on_main_thread!
    // never deadlocks with setup() or synchronous IPC calls.
    std::thread::spawn(move || {
        let _ = app.global_shortcut().unregister_all();
        for hotkey in hotkeys.iter().map(|h| h.trim()).filter(|h| !h.is_empty()) {
            match app.global_shortcut().register(hotkey) {
                Ok(()) => eprintln!("[PinSnap] Registered global hotkey: {hotkey}"),
                Err(err) => eprintln!("[PinSnap] Failed to register hotkey '{hotkey}': {err}"),
            }
        }
    });
}

static QUICK_BAR_COUNTER: AtomicU64 = AtomicU64::new(0);

/// Hides open quick bars at once. Each one closes itself after finishing its history save.
fn retire_quick_bars(app: &AppHandle) {
    for (label, win) in app.webview_windows() {
        if label.starts_with("quickbar-") {
            let _ = win.hide();
            let _ = win.emit_to(label.as_str(), "pinsnap:quick-retire", ());
        }
    }
}

#[cfg(target_os = "macos")]
fn show_quick_bar(app: &AppHandle, doc: ImageDocument) {
    const WIDTH: f64 = 372.0;
    const HEIGHT: f64 = 116.0;
    const MARGIN: f64 = 16.0;

    let label = format!(
        "quickbar-{}",
        QUICK_BAR_COUNTER.fetch_add(1, Ordering::Relaxed)
    );
    *app.state::<AppState>().quick_capture.lock().unwrap() = Some(QuickCapture {
        window_label: label.clone(),
        doc: doc.clone(),
    });

    let win = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("index.html#quickbar".into()))
        .title("PinSnap")
        .inner_size(WIDTH, HEIGHT)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .visible_on_all_workspaces(true)
        .accept_first_mouse(true)
        .resizable(false)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build();
    let Ok(win) = win else {
        open_editor(app, EditorPayload::new(doc));
        return;
    };

    let monitor = app
        .cursor_position()
        .ok()
        .and_then(|p| app.monitor_from_point(p.x, p.y).ok().flatten())
        .or_else(|| win.primary_monitor().ok().flatten());
    if let Some(monitor) = monitor {
        let scale = monitor.scale_factor();
        let area = monitor.work_area();
        let origin = area.position.to_logical::<f64>(scale);
        let size = area.size.to_logical::<f64>(scale);
        let _ = win.set_position(tauri::LogicalPosition::new(
            origin.x + size.width - WIDTH - MARGIN,
            origin.y + size.height - HEIGHT - MARGIN,
        ));
    }
    let _ = win.show();
}

fn close_toast(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("toast") {
        let _ = win.close();
    }
}

fn show_toast(app: &AppHandle, payload: ToastPayload) {
    close_toast(app);
    let url = WebviewUrl::App("index.html#toast".into());
    if let Ok(win) = WebviewWindowBuilder::new(app, "toast", url)
        .title("PinSnap")
        .inner_size(356.0, 104.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .resizable(false)
        .skip_taskbar(true)
        .visible(false)
        .build()
    {
        if let Ok(Some(monitor)) = win.primary_monitor() {
            let size = monitor.size();
            let scale = monitor.scale_factor();
            let logical_w = size.width as f64 / scale;
            let logical_h = size.height as f64 / scale;
            let _ = win.set_position(tauri::LogicalPosition::new(
                (logical_w - 372.0).max(16.0),
                (logical_h - 148.0).max(16.0),
            ));
        }

        let app_for_emit = app.clone();
        let payload_clone = payload.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(280));
            if let Some(w) = app_for_emit.get_webview_window("toast") {
                let _ = w.emit("pinsnap:toast-payload", payload_clone);
                let _ = w.show();
            }
            std::thread::sleep(Duration::from_millis(5500));
            close_toast(&app_for_emit);
        });
    }
}

fn start_screenshot_watcher(app: &AppHandle, settings: &AppSettings) {
    let state = app.state::<AppState>();
    let mut watcher_guard = state.watcher.lock().unwrap();
    *watcher_guard = None;

    if !settings.watch_screenshots {
        return;
    }
    let watch_dir = PathBuf::from(&settings.screenshot_folder);
    if !watch_dir.exists() {
        return;
    }

    // Record existing files so we only alert on brand-new screenshots
    {
        let mut seen = state.seen_files.lock().unwrap();
        seen.clear();
        if let Ok(entries) = fs::read_dir(&watch_dir) {
            for e in entries.flatten() {
                seen.insert(e.path().to_string_lossy().to_string());
            }
        }
    }

    let app_handle = app.clone();
    let save_folder = settings.save_folder.clone();

    if let Ok(mut watcher) = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        let Ok(event) = res else { return };
        if !matches!(event.kind, EventKind::Create(_) | EventKind::Modify(_)) {
            return;
        }
        for path in event.paths {
            if !is_watchable_screenshot(&path, &save_folder) {
                continue;
            }
            let key = path.to_string_lossy().to_string();
            {
                let st = app_handle.state::<AppState>();
                let mut seen = st.seen_files.lock().unwrap();
                if seen.contains(&key) {
                    continue;
                }
                seen.insert(key.clone());
            }

            let app_clone = app_handle.clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(450));
                if let Some(doc) = read_image_doc(&path) {
                    let file_name = path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("Screenshot.png")
                        .to_string();
                    show_toast(
                        &app_clone,
                        ToastPayload {
                            file_path: path.to_string_lossy().to_string(),
                            file_name,
                            preview_data_url: doc.data_url,
                        },
                    );
                }
            });
        }
    }) {
        if watcher.watch(&watch_dir, RecursiveMode::NonRecursive).is_ok() {
            *watcher_guard = Some(watcher);
        }
    }
}

#[tauri::command]
fn quick_capture_get(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, AppState>,
) -> Option<ImageDocument> {
    let guard = state.quick_capture.lock().unwrap();
    guard
        .as_ref()
        .filter(|q| q.window_label == window.label())
        .map(|q| q.doc.clone())
}

#[tauri::command(async)]
fn quick_capture_annotate(
    app: AppHandle,
    window: tauri::WebviewWindow,
    annotations: serde_json::Value,
    history_id: Option<String>,
    scanned: bool,
) {
    let quick = {
        let state = app.state::<AppState>();
        let mut guard = state.quick_capture.lock().unwrap();
        guard.take_if(|q| q.window_label == window.label())
    };
    let _ = window.close();
    if let Some(quick) = quick {
        let mut payload = EditorPayload::new(quick.doc);
        payload.annotations = annotations;
        payload.history_id = history_id;
        payload.scanned = scanned;
        open_editor(&app, payload);
    }
}

#[tauri::command(async)]
fn quick_capture_close(app: AppHandle, window: tauri::WebviewWindow, restore_focus: bool) {
    let state = app.state::<AppState>();
    state
        .quick_capture
        .lock()
        .unwrap()
        .take_if(|q| q.window_label == window.label());
    let _ = window.close();
    let previous = state.previous_app.lock().unwrap().take();
    #[cfg(target_os = "macos")]
    if let (true, Some(pid)) = (restore_focus, previous) {
        let _ = app.run_on_main_thread(move || macos::activate_app(pid));
    }
    #[cfg(not(target_os = "macos"))]
    let _ = (restore_focus, previous);
}

#[tauri::command]
fn settings_get(state: tauri::State<'_, AppState>) -> AppSettings {
    state.settings.lock().unwrap().clone()
}

#[tauri::command]
fn settings_update(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    patch: serde_json::Value,
) -> AppSettings {
    let prev = state.settings.lock().unwrap().clone();
    let mut val = serde_json::to_value(&prev).unwrap();
    if let (Some(dst), Some(src)) = (val.as_object_mut(), patch.as_object()) {
        for (k, v) in src {
            dst.insert(k.clone(), v.clone());
        }
    }
    let next: AppSettings = serde_json::from_value(val).unwrap_or(prev.clone());
    *state.settings.lock().unwrap() = next.clone();
    persist_settings(&app, &next);

    if next.hotkey != prev.hotkey || next.recapture_hotkey != prev.recapture_hotkey {
        register_global_hotkeys(&app, &next);
    }
    if next.watch_screenshots != prev.watch_screenshots
        || next.screenshot_folder != prev.screenshot_folder
        || next.save_folder != prev.save_folder
    {
        start_screenshot_watcher(&app, &next);
    }
    if next.max_saved_exports != prev.max_saved_exports || next.save_folder != prev.save_folder {
        prune_saved_exports(&next);
    }
    if next.open_at_login != prev.open_at_login {
        if next.open_at_login {
            let _ = app.autolaunch().enable();
        } else {
            let _ = app.autolaunch().disable();
        }
    }
    next
}

#[tauri::command]
fn select_folder(app: AppHandle, default_path: Option<String>) -> Option<String> {
    let mut dialog = app.dialog().file();
    if let Some(p) = default_path {
        dialog = dialog.set_directory(PathBuf::from(p));
    }
    dialog
        .blocking_pick_folder()
        .map(|p| p.to_string())
}

#[tauri::command]
fn capture_screen(app: AppHandle) -> serde_json::Value {
    trigger_capture(app);
    serde_json::json!({ "ok": true })
}

#[tauri::command]
fn open_screen_recording_settings() {
    #[cfg(target_os = "macos")]
    let _ = Command::new("/usr/bin/open")
        .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture")
        .spawn();
}

#[tauri::command]
fn take_pending_capture(state: tauri::State<'_, AppState>) -> Option<EditorPayload> {
    state.pending_editor.lock().unwrap().take()
}

#[tauri::command]
fn copy_text(text: String) -> serde_json::Value {
    let ok = Clipboard::new()
        .and_then(|mut cb| cb.set_text(text))
        .is_ok();
    serde_json::json!({ "ok": ok })
}

#[tauri::command]
fn copy_image_data_url(data_url: String) -> serde_json::Value {
    let res = (|| -> Result<(), String> {
        let bytes = data_url_to_bytes(&data_url)?;
        let decoder = png::Decoder::new(bytes.as_slice());
        let mut reader = decoder.read_info().map_err(|e| e.to_string())?;
        let mut buf = vec![0; reader.output_buffer_size()];
        let info = reader.next_frame(&mut buf).map_err(|e| e.to_string())?;
        let raw = &buf[..info.buffer_size()];

        let rgba: Vec<u8> = match info.color_type {
            png::ColorType::Rgba => raw.to_vec(),
            png::ColorType::Rgb => raw
                .chunks_exact(3)
                .flat_map(|c| [c[0], c[1], c[2], 255])
                .collect(),
            _ => return Err("Unsupported PNG color type".into()),
        };

        let mut cb = Clipboard::new().map_err(|e| e.to_string())?;
        cb.set_image(ImageData {
            width: info.width as usize,
            height: info.height as usize,
            bytes: Cow::Owned(rgba),
        })
        .map_err(|e| e.to_string())?;
        Ok(())
    })();
    serde_json::json!({ "ok": res.is_ok() })
}

#[tauri::command]
fn save_auto_and_copy_prompt(
    state: tauri::State<'_, AppState>,
    data_url: String,
    prompt_template: String,
) -> SaveResult {
    let settings = state.settings.lock().unwrap().clone();
    let dir = PathBuf::from(&settings.save_folder);
    if let Err(e) = fs::create_dir_all(&dir) {
        return SaveResult {
            ok: false,
            file_path: None,
            canceled: None,
            error: Some(e.to_string()),
            final_prompt: None,
        };
    }

    let file_name = format!("pinsnap-{}.png", Local::now().format("%Y%m%d-%H%M%S"));
    let file_path = dir.join(file_name);
    let bytes = match data_url_to_bytes(&data_url) {
        Ok(b) => b,
        Err(e) => {
            return SaveResult {
                ok: false,
                file_path: None,
                canceled: None,
                error: Some(e),
                final_prompt: None,
            }
        }
    };

    if let Err(e) = fs::write(&file_path, bytes) {
        return SaveResult {
            ok: false,
            file_path: None,
            canceled: None,
            error: Some(e.to_string()),
            final_prompt: None,
        };
    }

    prune_saved_exports(&settings);

    let path_str = file_path.to_string_lossy().to_string();
    let final_prompt = if prompt_template.contains(IMAGE_PATH_PLACEHOLDER) {
        prompt_template.replace(IMAGE_PATH_PLACEHOLDER, &path_str)
    } else {
        format!("{}\n\nScreenshot: `{}`", prompt_template, path_str)
    };

    let _ = Clipboard::new().and_then(|mut cb| cb.set_text(final_prompt.clone()));

    SaveResult {
        ok: true,
        file_path: Some(path_str),
        canceled: None,
        error: None,
        final_prompt: Some(final_prompt),
    }
}

#[tauri::command]
fn save_png_dialog(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    data_url: String,
) -> SaveResult {
    let settings = state.settings.lock().unwrap().clone();
    let dir = PathBuf::from(&settings.save_folder);
    let _ = fs::create_dir_all(&dir);
    let default_name = format!("pinsnap-{}.png", Local::now().format("%Y%m%d-%H%M%S"));

    let Some(target) = app
        .dialog()
        .file()
        .set_directory(&dir)
        .set_file_name(&default_name)
        .add_filter("PNG Image", &["png"])
        .blocking_save_file()
    else {
        return SaveResult {
            ok: false,
            file_path: None,
            canceled: Some(true),
            error: None,
            final_prompt: None,
        };
    };

    let path_str = target.to_string();
    match data_url_to_bytes(&data_url).and_then(|b| fs::write(&path_str, b).map_err(|e| e.to_string())) {
        Ok(()) => SaveResult {
            ok: true,
            file_path: Some(path_str),
            canceled: None,
            error: None,
            final_prompt: None,
        },
        Err(e) => SaveResult {
            ok: false,
            file_path: None,
            canceled: None,
            error: Some(e),
            final_prompt: None,
        },
    }
}

#[tauri::command]
fn read_image_file(file_path: String) -> Option<ImageDocument> {
    read_image_doc(Path::new(&file_path))
}

#[tauri::command]
fn get_storage_stats(state: tauri::State<'_, AppState>) -> StorageStats {
    let settings = state.settings.lock().unwrap().clone();
    let items = list_managed_exports(&settings.save_folder);
    let total_bytes: u64 = items.iter().map(|i| i.3).sum();
    StorageStats {
        count: items.len(),
        total_bytes,
    }
}

#[tauri::command]
fn clear_saved_exports(state: tauri::State<'_, AppState>) -> serde_json::Value {
    let settings = state.settings.lock().unwrap().clone();
    let items = list_managed_exports(&settings.save_folder);
    let mut removed = 0usize;
    for (_, path, _, _) in items {
        if fs::remove_file(path).is_ok() {
            removed += 1;
        }
    }
    let stats = StorageStats {
        count: 0,
        total_bytes: 0,
    };
    serde_json::json!({ "removed": removed, "stats": stats })
}

#[tauri::command]
fn delete_saved_file(state: tauri::State<'_, AppState>, file_path: String) -> serde_json::Value {
    let settings = state.settings.lock().unwrap().clone();
    // Only allow deleting files inside PinSnap's own save folder. Resolve both paths first so
    // "..", or a symlink, cannot point outside it.
    if let (Ok(target), Ok(save_dir)) = (
        fs::canonicalize(&file_path),
        fs::canonicalize(&settings.save_folder),
    ) {
        if target.starts_with(&save_dir) && target.is_file() {
            return serde_json::json!({ "ok": fs::remove_file(&target).is_ok() });
        }
    }
    serde_json::json!({ "ok": false })
}

/// `words` asks for per-word boxes without language correction, which the secret scan needs.
#[tauri::command(async)]
fn extract_text_ocr(app: AppHandle, data_url: String, words: Option<bool>) -> OcrRawResult {
    let result = data_url_to_bytes(&data_url)
        .and_then(|bytes| run_ocr(&app, &bytes, words.unwrap_or(false)));
    match result {
        Ok(raw) => OcrRawResult {
            ok: true,
            raw: Some(raw),
            is_json: cfg!(target_os = "macos"),
            error: None,
        },
        Err(error) => OcrRawResult {
            ok: false,
            raw: None,
            is_json: false,
            error: Some(error),
        },
    }
}

#[cfg(target_os = "macos")]
fn run_ocr(app: &AppHandle, bytes: &[u8], words: bool) -> Result<String, String> {
    let helper = app
        .path()
        .resource_dir()
        .ok()
        .map(|dir| dir.join("bin").join("pinsnap-ocr"))
        .filter(|p| p.exists())
        .unwrap_or_else(|| PathBuf::from("../build/bin/pinsnap-ocr"));
    let mut command = Command::new(helper);
    if words {
        command.arg("--words");
    }
    let mut child = command
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Could not start text recognition: {e}"))?;
    // The helper reads all of stdin before writing, so this cannot deadlock.
    child
        .stdin
        .take()
        .ok_or("Text recognition has no input")?
        .write_all(bytes)
        .map_err(|e| e.to_string())?;
    let out = child.wait_with_output().map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

#[cfg(target_os = "windows")]
fn run_ocr(_app: &AppHandle, bytes: &[u8], words: bool) -> Result<String, String> {
    if words {
        return Err("Automatic secret detection is only available on macOS".into());
    }
    let tmp = std::env::temp_dir().join(format!(
        "pinsnap-ocr-{}.png",
        Local::now().timestamp_millis()
    ));
    fs::write(&tmp, bytes).map_err(|e| e.to_string())?;
    let ps = r#"
param([string]$ImagePath)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
function Await($WinRtTask, $ResultType) {
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0].MakeGenericMethod($ResultType)
  $task = $asTask.Invoke($null, @($WinRtTask))
  $task.Wait()
  return $task.Result
}
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImagePath)) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
Write-Output $result.Text
"#;
    let out = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", ps, tmp.to_string_lossy().as_ref()])
        .output();
    let _ = fs::remove_file(&tmp);
    let out = out.map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn run_ocr(_app: &AppHandle, _bytes: &[u8], _words: bool) -> Result<String, String> {
    Err("OCR is supported on macOS and Windows".into())
}

#[tauri::command(async)]
fn annotate_toast_file(app: AppHandle, file_path: String) {
    close_toast(&app);
    if let Some(doc) = read_image_doc(Path::new(&file_path)) {
        open_editor(&app, EditorPayload::new(doc));
    } else {
        show_main_window(&app);
    }
}

#[tauri::command]
fn dismiss_toast(app: AppHandle) {
    close_toast(&app);
}

#[tauri::command]
fn set_always_on_top(app: AppHandle, enabled: bool) -> bool {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_always_on_top(enabled);
        return win.is_always_on_top().unwrap_or(enabled);
    }
    false
}

#[tauri::command]
fn window_minimize(app: AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.minimize();
    }
}

#[tauri::command]
fn window_maximize_toggle(app: AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        if win.is_maximized().unwrap_or(false) {
            let _ = win.unmaximize();
        } else {
            let _ = win.maximize();
        }
    }
}

#[tauri::command]
fn window_close(app: AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.hide();
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state != ShortcutState::Pressed {
                        return;
                    }
                    let recapture = app
                        .state::<AppState>()
                        .settings
                        .lock()
                        .unwrap()
                        .recapture_hotkey
                        .parse::<Shortcut>();
                    if recapture.is_ok_and(|r| r == *shortcut) {
                        trigger_recapture(app.clone());
                    } else {
                        trigger_capture(app.clone());
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            let handle = app.handle().clone();
            let settings = load_settings_from_disk(&handle);
            prune_saved_exports(&settings);

            app.manage(AppState {
                settings: Mutex::new(settings.clone()),
                watcher: Mutex::new(None),
                seen_files: Mutex::new(HashSet::new()),
                pending_editor: Mutex::new(None),
                quick_capture: Mutex::new(None),
                last_area: Mutex::new(None),
                previous_app: Mutex::new(None),
            });

            register_global_hotkeys(&handle, &settings);
            start_screenshot_watcher(&handle, &settings);

            // Build resident Menu Bar / System Tray
            let capture_item = MenuItem::with_id(app, "capture", "Capture Region", true, None::<&str>)?;
            let recapture_item =
                MenuItem::with_id(app, "recapture", "Re-capture Last Area", true, None::<&str>)?;
            let open_item = MenuItem::with_id(app, "open", "Open PinSnap", true, None::<&str>)?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let watch_item = CheckMenuItem::with_id(
                app,
                "watch",
                "Watch Screenshot Folder",
                true,
                settings.watch_screenshots,
                None::<&str>,
            )?;
            let settings_item = MenuItem::with_id(app, "settings", "Settings…", true, None::<&str>)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit PinSnap", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[
                    &capture_item,
                    &recapture_item,
                    &open_item,
                    &sep1,
                    &watch_item,
                    &settings_item,
                    &sep2,
                    &quit_item,
                ],
            )?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("PinSnap — Screenshot-to-Prompt Annotator")
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "capture" => trigger_capture(app.clone()),
                    "recapture" => trigger_recapture(app.clone()),
                    "open" => show_main_window(app),
                    "watch" => {
                        let st = app.state::<AppState>();
                        let mut s = st.settings.lock().unwrap().clone();
                        s.watch_screenshots = !s.watch_screenshots;
                        *st.settings.lock().unwrap() = s.clone();
                        persist_settings(app, &s);
                        start_screenshot_watcher(app, &s);
                    }
                    "settings" => {
                        show_main_window(app);
                        let _ = app.emit("pinsnap:open-settings", ());
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                });

            #[cfg(target_os = "macos")]
            {
                let icon_path = app
                    .path()
                    .resource_dir()
                    .ok()
                    .map(|d| d.join("assets").join("trayTemplate.png"))
                    .filter(|p| p.exists())
                    .unwrap_or_else(|| PathBuf::from("../assets/trayTemplate.png"));
                if let Ok(img) = tauri::image::Image::from_path(icon_path) {
                    tray_builder = tray_builder.icon_templated(img);
                }
            }

            #[cfg(not(target_os = "macos"))]
            {
                let icon_path = app
                    .path()
                    .resource_dir()
                    .ok()
                    .map(|d| d.join("assets").join("tray-win.png"))
                    .filter(|p| p.exists())
                    .unwrap_or_else(|| PathBuf::from("../assets/tray-win.png"));
                if let Ok(img) = tauri::image::Image::from_path(icon_path) {
                    tray_builder = tray_builder.icon(img);
                }
            }

            let _ = tray_builder.build(app)?;

            // Hide to tray on close instead of quitting
            if let Some(main_win) = app.get_webview_window("main") {
                let win_clone = main_win.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            settings_get,
            settings_update,
            select_folder,
            capture_screen,
            open_screen_recording_settings,
            take_pending_capture,
            copy_text,
            copy_image_data_url,
            save_auto_and_copy_prompt,
            save_png_dialog,
            read_image_file,
            get_storage_stats,
            clear_saved_exports,
            delete_saved_file,
            history::history_create,
            history::history_update,
            history::history_list,
            history::history_open,
            history::history_delete,
            history::history_clear,
            quick_capture_get,
            quick_capture_annotate,
            quick_capture_close,
            extract_text_ocr,
            annotate_toast_file,
            dismiss_toast,
            set_always_on_top,
            window_minimize,
            window_maximize_toggle,
            window_close,
        ])
        .run(tauri::generate_context!())
        .expect("error while running PinSnap");
}
