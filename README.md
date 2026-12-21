<p align="center">
  <img src="assets/icon.png" width="96" height="96" alt="PinSnap logo" />
</p>

<h1 align="center">PinSnap</h1>

<p align="center">
  <strong>Screenshot-to-prompt annotator for macOS &amp; Windows.</strong><br/>
  Drop numbered pins on any UI, redact sensitive data, and copy a structured AI prompt with the saved PNG path in one click.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/macOS-Apple%20Silicon-000000?style=flat-square&logo=apple&logoColor=white" alt="macOS" />
  <img src="https://img.shields.io/badge/Windows-NSIS%20%26%20Portable-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Windows" />
  <img src="https://img.shields.io/badge/Tauri%20v2%20%2B%20React%20%2B%20Tailwind%20v4-~8.7%20MB-6366F1?style=flat-square" alt="Tech Stack" />
  <img src="https://img.shields.io/badge/License-MIT-10B981?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <img src="docs/screenshots/workspace.png" alt="PinSnap Annotation Workspace" width="960" />
</p>

---

## Why PinSnap?

Describing visual changes to coding agents (Claude Code, Codex, Cursor, T3 Code, ChatGPT) in plain text (*"fix the alignment on the second card in the top right"*) is slow and ambiguous.

**PinSnap turns visual feedback into a 3-step loop:**

1. **Capture, paste, or drop** a screenshot (`⌥⇧2` / `⌘V` / drag & drop).
2. **Mark up the screenshot** with numbered pins, boxes, arrows, text, spotlights, or redactions.
3. **Press `⌘↵` (`Copy Prompt for AI`)** to save a HiDPI PNG to `~/Pictures/PinSnap/` and copy a structured prompt with the file path to your clipboard.

### Example Clipboard Output

```markdown
## UI Review & Requested Changes
Annotated screenshot: `/Users/you/Pictures/PinSnap/pinsnap-20261217-124500.png`

**Context:** Polish header spacing and alert hierarchy

Please address each numbered pin marked on the screenshot:
1. **[Pin #1 — top-right]** Increase horizontal padding and align with search bar
2. **[Pin #2 — top-center]** Add subtle red tint badge so error spike stands out
```

---

## Home Screen

Open PinSnap to capture, paste, reopen a recent screenshot, or load the built-in sample to try the editor right away.

<p align="center">
  <img src="docs/screenshots/home.png" alt="PinSnap Home Screen" width="880" />
</p>

---

## Features

- **Capture & Import**
  - **Global Shortcut (`⌥⇧2` on macOS / `Alt+Shift+2` on Windows):** Native interactive region capture (`screencapture -i -r`) on macOS and a fullscreen region overlay on Windows. Customizable in Settings.
  - **Paste or Drag & Drop (`⌘V` / `Ctrl+V`):** Paste from the clipboard or drop any PNG, JPG, or WebP without needing Screen Recording permission.
  - **Screenshot Folder Watcher:** Watches your OS screenshot folder (`com.apple.screencapture` / `~/Desktop` on macOS, `~/Pictures/Screenshots` on Windows) and shows a 5-second toast to open new captures in PinSnap.
- **Annotation Tools & Inline Customization**
  - **Pin (`1`):** Drop numbered pins, drag to move, change color, and delete with automatic `1..N` renumbering.
  - **Box (`2`):** Highlight a region with a linked numbered note. Customize fill (`Tint` / `Outline`), stroke (`S` / `M` / `L`), and color.
  - **Arrow (`3`):** Point to specific elements with `Solid` or `Dashed` lines, adjustable stroke (`S` / `M` / `L`), and color.
  - **Text (`T`):** Inline editable labels with `Filled`, `Light`, or `Plain` styles, `S` / `M` / `L` sizing, and color.
  - **Redact (`4`):** Cover private text using `Solid` (with color swatches), `Blur`, or `Pixel` mosaic, burned into the exported image.
  - **Spotlight (`5`):** Dim the rest of the screenshot around one or more focus areas, with adjustable dim strength (`Soft` / `Med` / `Deep`) and optional border rim.
  - **Crop (`6`):** Select a region to keep, press `Enter` to apply or `Esc`/`Del` to cancel.
  - **Color Picker (`I`):** Sample any pixel to copy its `#HEX` value.
  - Click any shape on the canvas to select, move, resize, restyle via its floating style bar, or delete with `Delete` / `Backspace`.
- **Quick Bar (macOS):** After a shortcut capture, a small floating bar lets you Copy, Annotate, run OCR, or Discard without opening the main window.
- **Automatic Secret Check (macOS):** Scans new captures on-device for emails, API keys, passwords, and card numbers, and covers matches with solid redactions. OCR can miss things, so review before sharing.
- **Capture History:** Keeps the last 30 captures reopenable with editable annotations. Redactions are painted into the stored image so hidden text is not saved.
- **Side-by-Side Compare & Re-capture (macOS, `⌥⇧R`):** Compare against a reference image (e.g. Figma) or re-capture the last area to see before and after side by side.
- **OCR (`Copy Text`):** Extracts text from the screenshot as Markdown using native Apple Vision on macOS or Windows OCR.
- **AI Prompt Composer & Exports**
  - Optional overall goal, 4 quick presets, and 3 prompt formats (**Agent**, **Bullets**, **Compact**) with 3×3 region labels (`top-left`, `center`, `bottom-right`).
  - One-click **Copy Prompt for AI** (`⌘↵`), **Copy Image** (`⌘C` or `⌘⇧C`), and **Save PNG** (`⌘S`).
- **Storage & Native Footprint**
  - Auto-cleanup keeps the latest `30` saved PNGs by default (configurable to `15`, `30`, `50`, or `All`, plus a 1-click **Clear** in Settings).
  - Exports up to `2400px` on the long edge, lives in the menu bar / system tray when idle, and supports Light and Dark mode.

---

## Keyboard Shortcuts

| Action | macOS | Windows |
| --- | --- | --- |
| Capture Screen Region (Global) | `⌥ ⇧ 2` | `Alt + Shift + 2` |
| Re-capture Last Area (Global) | `⌥ ⇧ R` | `Alt + Shift + R` |
| Paste Screenshot | `⌘ V` | `Ctrl + V` |
| Pin / Box / Arrow / Redact / Spotlight / Crop | `1` – `6` | `1` – `6` |
| Text / Color Picker | `T` / `I` | `T` / `I` |
| Undo / Redo | `⌘ Z` / `⌘ ⇧ Z` | `Ctrl + Z` / `Ctrl + Shift + Z` |
| Zoom Fit | `⌘ 0` | `Ctrl + 0` |
| Delete Selected Annotation / Cancel Crop | `Delete` / `Backspace` | `Delete` / `Backspace` |
| Unfocus Note Input / Cancel Crop | `Esc` | `Esc` |
| **Copy Prompt for AI** (Save + Copy) | `⌘ ↵` | `Ctrl + Enter` |
| Copy Annotated PNG to Clipboard | `⌘ ⇧ C` | `Ctrl + Shift + C` |
| Save PNG… | `⌘ S` | `Ctrl + S` |

---

## Install

### macOS (Homebrew)

```bash
brew install --cask andreedyson/tap/pinsnap
```

> **Unsigned open-source build:** If macOS Gatekeeper blocks launch, run `xattr -dr com.apple.quarantine /Applications/PinSnap.app` (or install with `brew install --cask --no-quarantine andreedyson/tap/pinsnap`).

You can also download the latest `.dmg` or Windows installer from [GitHub Releases](https://github.com/andreedyson/pinsnap/releases/latest).

---

## Build from Source

Requires **Node.js 22+**, **pnpm 10+**, and **Rust** (`rustup`).

```bash
# 1. Clone & install dependencies
git clone https://github.com/andreedyson/pinsnap.git
cd pinsnap
pnpm install

# 2. Typecheck & run unit tests
pnpm typecheck
pnpm test

# 3. Build renderer + native macOS OCR helper
pnpm build
```

### Package & Local Install

```bash
# macOS: build, sign with a stable local cert, install to /Applications, and launch
pnpm install:mac

# macOS (.dmg installer)
pnpm tauri build --bundles dmg

# Windows (NSIS installer .exe)
pnpm tauri build --bundles nsis

# Regenerate platform icons (.icns, .ico, tray PNGs) from assets/icon.svg
pnpm build:icons
```

### Automated Releases

Tagging a release triggers [`.github/workflows/release.yml`](.github/workflows/release.yml) on `macos-latest` and `windows-latest`, building and attaching `.dmg` and Windows `.exe` installers to the GitHub Release:

```bash
git tag v1.0.0
git push origin v1.0.0
```

---

## macOS Permissions

- **Screen Recording:** On first use of `⌥⇧2`, macOS prompts for **Screen & System Audio Recording** (*System Settings → Privacy & Security → Screen & System Audio Recording*). Clipboard paste (`⌘V`), drag-and-drop, and folder watching work without it.
- **Stable Local Signing:** Running `pnpm install:mac` signs the app with a local certificate so macOS preserves Screen Recording permission across rebuilds.

---

## Tech Stack

- **Desktop:** Tauri v2 (Rust), ~8.7 MB macOS `.app` bundle (native WKWebView / WebView2, no bundled Chromium)
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons
- **OCR:** Native Apple Vision helper on macOS & native Windows OCR with Markdown formatting
- **Testing:** Vitest (62 unit tests covering prompt formatting, pin renumbering, shape drag/hit-testing, text styles, crop remapping, secret detection, Markdown OCR, watcher filtering, and export retention)

---

## License

[MIT](LICENSE)
