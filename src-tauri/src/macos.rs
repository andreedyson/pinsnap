use crate::{read_image_doc, ImageDocument};
use chrono::Local;
use objc2_app_kit::{NSApplicationActivationOptions, NSRunningApplication, NSWorkspace};
use std::ffi::c_void;
use std::fs;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::time::Duration;

#[repr(C)]
#[derive(Clone, Copy)]
struct CGPoint {
    x: f64,
    y: f64,
}

#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGPreflightScreenCaptureAccess() -> bool;
    fn CGRequestScreenCaptureAccess() -> bool;
    fn CGEventCreate(source: *const c_void) -> *const c_void;
    fn CGEventGetLocation(event: *const c_void) -> CGPoint;
    fn CGEventSourceButtonState(state: i32, button: u32) -> bool;
}

#[link(name = "CoreFoundation", kind = "framework")]
extern "C" {
    fn CFRelease(value: *const c_void);
}

pub type Rect = (i32, i32, i32, i32);

pub struct Capture {
    pub doc: ImageDocument,
    /// None when a whole window was picked, because its position is unknown
    pub rect: Option<Rect>,
}

pub fn ensure_screen_access() -> bool {
    unsafe { CGPreflightScreenCaptureAccess() || CGRequestScreenCaptureAccess() }
}

pub fn frontmost_app() -> Option<i32> {
    let app = NSWorkspace::sharedWorkspace().frontmostApplication()?;
    Some(app.processIdentifier())
}

pub fn activate_app(pid: i32) {
    if let Some(app) = NSRunningApplication::runningApplicationWithProcessIdentifier(pid) {
        app.activateWithOptions(NSApplicationActivationOptions::empty());
    }
}

fn mouse_location() -> Option<(f64, f64)> {
    unsafe {
        let event = CGEventCreate(std::ptr::null());
        if event.is_null() {
            return None;
        }
        let point = CGEventGetLocation(event);
        CFRelease(event);
        Some((point.x, point.y))
    }
}

fn left_button_down() -> bool {
    unsafe { CGEventSourceButtonState(0, 0) }
}

/// `screencapture` does not report where the selection was, so it is rebuilt from the mouse
/// drag and accepted only if its size matches the image.
fn selection_rect(down: (f64, f64), up: (f64, f64), px: (u32, u32)) -> Option<Rect> {
    let (w, h) = ((up.0 - down.0).abs(), (up.1 - down.1).abs());
    let scale = [2.0, 1.0, 3.0].into_iter().find(|scale| {
        (px.0 as f64 / scale - w).abs() <= 2.0 && (px.1 as f64 / scale - h).abs() <= 2.0
    })?;
    Some((
        down.0.min(up.0).floor() as i32,
        down.1.min(up.1).floor() as i32,
        (px.0 as f64 / scale).round() as i32,
        (px.1 as f64 / scale).round() as i32,
    ))
}

fn temp_png() -> PathBuf {
    std::env::temp_dir().join(format!(
        "pinsnap-capture-{}.png",
        Local::now().timestamp_millis()
    ))
}

/// Reads the capture and deletes the temporary file, whatever the outcome.
fn take_capture(path: &PathBuf) -> Option<ImageDocument> {
    let doc = read_image_doc(path);
    let _ = fs::remove_file(path);
    let mut doc = doc?;
    doc.source_label = Some("Screen Capture".to_string());
    doc.source_path = None;
    Some(doc)
}

/// Native region selection. Returns None when the user cancels.
pub fn capture_interactive() -> Result<Option<Capture>, String> {
    let tmp = temp_png();
    let mut child = Command::new("/usr/sbin/screencapture")
        .args(["-i", "-r", "-t", "png"])
        .arg(&tmp)
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;

    let mut was_down = left_button_down();
    let mut down = None;
    let mut drag = None;
    while child.try_wait().map_err(|e| e.to_string())?.is_none() {
        let is_down = left_button_down();
        if is_down != was_down {
            if is_down {
                down = mouse_location();
            } else {
                drag = down.zip(mouse_location());
            }
            was_down = is_down;
        }
        std::thread::sleep(Duration::from_millis(4));
    }
    let out = child.wait_with_output().map_err(|e| e.to_string())?;

    match take_capture(&tmp) {
        Some(doc) => {
            let rect =
                drag.and_then(|(down, up)| selection_rect(down, up, (doc.width, doc.height)));
            Ok(Some(Capture { doc, rect }))
        }
        None => match String::from_utf8_lossy(&out.stderr).trim() {
            "" => Ok(None),
            err => Err(err.to_string()),
        },
    }
}

pub fn capture_rect((x, y, w, h): Rect) -> Result<ImageDocument, String> {
    let tmp = temp_png();
    let out = Command::new("/usr/sbin/screencapture")
        .args(["-x", "-r", "-t", "png"])
        .arg(format!("-R{x},{y},{w},{h}"))
        .arg(&tmp)
        .output()
        .map_err(|e| e.to_string())?;
    take_capture(&tmp).ok_or_else(|| {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        if err.is_empty() {
            "Could not capture that area".to_string()
        } else {
            err
        }
    })
}

#[cfg(test)]
mod tests {
    use super::selection_rect;

    #[test]
    fn rebuilds_a_retina_selection_dragged_in_any_direction() {
        let expected = Some((100, 50, 300, 200));
        assert_eq!(selection_rect((100.0, 50.0), (400.0, 250.0), (600, 400)), expected);
        assert_eq!(selection_rect((400.0, 250.0), (100.0, 50.0), (600, 400)), expected);
    }

    #[test]
    fn supports_displays_left_of_the_main_one() {
        assert_eq!(
            selection_rect((-500.0, 10.0), (-400.0, 60.0), (100, 50)),
            Some((-500, 10, 100, 50))
        );
    }

    #[test]
    fn rejects_window_captures() {
        assert_eq!(selection_rect((300.0, 300.0), (300.0, 300.0), (1600, 1200)), None);
    }
}
