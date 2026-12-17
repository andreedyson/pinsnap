<p align="center">
  <img src="assets/icon.png" width="96" height="96" alt="PinSnap logo" />
</p>

<h1 align="center">PinSnap</h1>

<p align="center">
  <strong>Cross-platform (macOS + Windows) screenshot-to-prompt annotator for AI coding &amp; UI workflows.</strong><br/>
  Drop numbered pins, blur sensitive data, and copy a structured Markdown prompt + saved PNG path in one click.
</p>

---

## Features

- **Three Effortless Capture Flows**
  - **Global Hotkey (`Cmd+Shift+2` on macOS / `Ctrl+Shift+2` on Windows):** Native interactive region capture (`screencapture -i -r`) on macOS and a crisp fullscreen region-selection overlay on Windows.
  - **Instant Paste / Drag & Drop (`Cmd/Ctrl+V`):** Paste directly from your clipboard or drop any PNG/JPG/WebP without needing Screen Recording permission.
  - **Auto Screenshot Folder Watcher:** Watches your OS screenshot folder (`com.apple.screencapture` / `~/Desktop` on macOS, `~/Pictures/Screenshots` on Windows) and pops a 5-second floating toast to annotate immediately.
- **Studio-Grade HiDPI Annotation Canvas**
  - **Numbered Pins (`1`)** with drag-to-reposition, hover-sync with sidebar notes, and clean auto-renumbering (`1..N`) on delete.
  - **Highlight Box (`2`)**, **Directional Arrow (`3`)**, and **Blur / Redact (`4`)** for hiding emails, tokens, or API keys before sharing with AI agents.
  - **2× HiDPI Flattened Export** so annotations stay razor-sharp for both humans and vision models.
- **Right-Hand AI Prompt Composer**
  - Optional 1-line overall instruction + 3 output formats (`Agent Prompt`, `Bullet List`, `Compact`) with automatic 3×3 region labeling (`top-right`, `center`, etc.).
  - **`Copy Prompt + Saved Path` (`Cmd/Ctrl+Enter`):** Saves the 2× PNG to `~/Pictures/PinSnap/pinsnap-YYYYMMDD-HHMMSS.png` and copies the structured prompt with the exact file path to your clipboard.
  - **`Copy Image` (`Cmd/Ctrl+Shift+C`)** & **`Save PNG…` (`Cmd/Ctrl+S`)**.
- **Lightweight & Native-Feeling**
  - Resident menu bar / system tray icon when idle, Light & Dark mode following OS appearance, and an interactive **Try Sample UI Screenshot** mode on first launch.

---

## Keyboard Shortcuts

| Action | macOS | Windows |
| --- | --- | --- |
| Capture Screen Region (Global) | `⌘ ⇧ 2` | `Ctrl + Shift + 2` |
| Paste Screenshot | `⌘ V` | `Ctrl + V` |
| Numbered Pin / Box / Arrow / Blur | `1` / `2` / `3` / `4` | `1` / `2` / `3` / `4` |
| Undo / Redo | `⌘ Z` / `⌘ ⇧ Z` | `Ctrl + Z` / `Ctrl + Shift + Z` |
| Zoom Fit | `⌘ 0` | `Ctrl + 0` |
| Delete Selected Annotation | `Delete` / `Backspace` | `Delete` / `Backspace` |
| Copy Prompt + Saved Path | `⌘ ↵` | `Ctrl + Enter` |
| Copy Annotated PNG to Clipboard | `⌘ ⇧ C` | `Ctrl + Shift + C` |
| Save PNG… | `⌘ S` | `Ctrl + S` |

---

## Development & Packaging

Requires **Node.js 22+** and **pnpm 10+**.

```bash
# Install dependencies
pnpm install

# Regenerate all macOS (.icns), Windows (.ico), and tray icons from assets/icon.svg
pnpm build:icons

# Typecheck & run unit tests
pnpm typecheck
pnpm test

# Build renderer + Electron main/preload
pnpm build

# Package macOS .app & .dmg (run on macOS)
pnpm dist:mac

# Package Windows NSIS installer & portable .exe (run on Windows)
pnpm dist:win
```

### Automated Cross-Platform Releases

Pushing a version tag (e.g., `git tag v1.0.0 && git push --tags`) triggers [`.github/workflows/release.yml`](.github/workflows/release.yml) on both `macos-latest` and `windows-latest`, attaching `.dmg`, NSIS `.exe`, and portable `.exe` artifacts automatically.

### macOS Permissions Note

On first use of the global screen capture shortcut (`⌘⇧2`), macOS will prompt you to allow **Screen Recording** for PinSnap (*System Settings → Privacy & Security → Screen & System Audio Recording*). Clipboard paste (`⌘V`), drag-and-drop, and screenshot folder watching work immediately without Screen Recording permission.

---

## License

[MIT](LICENSE)
