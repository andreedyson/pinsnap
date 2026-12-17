<p align="center">
  <img src="assets/icon.png" width="96" height="96" alt="PinSnap logo" />
</p>

<h1 align="center">PinSnap</h1>

<p align="center">
  <strong>Screenshot-to-prompt annotator for macOS &amp; Windows.</strong><br/>
  Drop numbered pins on any UI, blur sensitive data, and copy a structured AI prompt + saved PNG path in one click.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/macOS-Apple%20Silicon-000000?style=flat-square&logo=apple&logoColor=white" alt="macOS" />
  <img src="https://img.shields.io/badge/Windows-NSIS%20%26%20Portable-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Windows" />
  <img src="https://img.shields.io/badge/Tauri%20v2%20%2B%20React%20%2B%20Tailwind%20v4-~8.6%20MB-6366F1?style=flat-square" alt="Tech Stack" />
  <img src="https://img.shields.io/badge/License-MIT-10B981?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <img src="docs/screenshots/workspace.png" alt="PinSnap Annotation Workspace" width="960" />
</p>

---

## Why PinSnap?

When reviewing UI with coding agents (Claude Code, Codex, Cursor, T3 Code, ChatGPT), writing *"change the second card on the top right and fix the button alignment"* is slow and ambiguous.

**PinSnap turns visual UI feedback into an unambiguous 3-step loop:**

1. **Capture, Paste, or Drop** a screenshot (`⌘⇧2` / `⌘V` / drag & drop).
2. **Click to drop numbered pins** (`1`, `2`, `3`…) and write short notes next to each pin.
3. **Press `⌘↵` (`Copy Prompt for AI`)** — PinSnap flattens a crisp HiDPI PNG into `~/Pictures/PinSnap/` and copies a structured prompt with the exact file path to your clipboard.

### Example Output Copied to Clipboard

```markdown
## UI Review & Requested Changes
Annotated screenshot: `/Users/you/Pictures/PinSnap/pinsnap-20261217-124500.png`

**Context:** Polish header spacing and alert hierarchy

Please address each numbered pin marked on the screenshot:
1. **[Pin #1 — top-right]** Increase horizontal padding and align with search bar
2. **[Pin #2 — top-center]** Add subtle red tint badge so error spike stands out
```

---

## Clean, Beginner-Friendly Home Screen

No cluttered toolbars before you start — open PinSnap, pick one of 3 clear capture actions, or click **Try with a Sample Screenshot** to test everything in 2 seconds.

<p align="center">
  <img src="docs/screenshots/home.png" alt="PinSnap Home Screen" width="880" />
</p>

---

## Features

- **Three Effortless Capture Flows**
  - **Global Shortcut (`⌘⇧2` on macOS / `Ctrl+Shift+2` on Windows):** Native interactive region capture (`screencapture -i -r`) on macOS and a fullscreen region-selection overlay on Windows. Customizable in Settings.
  - **Instant Paste / Drag & Drop (`⌘V` / `Ctrl+V`):** Paste straight from your clipboard or drop any PNG/JPG/WebP — works immediately without Screen Recording permission.
  - **Auto Screenshot Folder Watcher:** Watches your OS screenshot folder (`com.apple.screencapture` / `~/Desktop` on macOS, `~/Pictures/Screenshots` on Windows) and shows a 5-second floating toast to open new screenshots in PinSnap.
- **Studio Canvas & Floating Tool Dock**
  - **Pin (`1`)** — Click anywhere to drop a numbered badge, drag to reposition, delete with automatic `1..N` renumbering, and hover-sync with sidebar notes.
  - **Box (`2`)** — Highlight a UI region with a linked numbered note.
  - **Arrow (`3`)** — Crisp directional pointer arrow.
  - **Redact (`4`)** — Cover private text with a solid block. Nothing underneath is kept in the exported image.
  - **Live Contextual Hint** — A subtle 1-line hint above the dock tells you exactly what the active tool does.
- **Quick Bar (macOS)** — After a shortcut capture, a small floating bar offers Copy, Annotate, Copy Text, and Discard without opening the editor.
- **Automatic Secret Check (macOS)** — New images are checked on-device for emails, API keys, passwords, and card numbers, and matches are covered. Text detection can miss things, so look before you share.
- **Capture History** — The last 30 captures stay reopenable with editable pins and notes. Covered areas are painted into the stored image, so the hidden text is never saved.
- **Re-capture Last Area (macOS, `⌥⇧R`)** — Captures the same area again and shows before and after side by side.
- **AI Prompt Composer**
  - Optional overall goal + 3 prompt formats (**Agent**, **Bullets**, **Compact**) with automatic 3×3 region labeling (`top-left`, `center`, `bottom-right`, etc.).
  - **One-click exports:** `Copy Prompt for AI` (`⌘↵`), `Copy Image` (`⌘⇧C`), and `Save PNG` (`⌘S`).
- **Storage-Friendly by Design**
  - Built-in **Auto-Cleanup** keeps the latest `30` auto-saved PNGs by default (configurable to `Last 15`, `Last 30`, `Last 50`, or `All`, plus a 1-click **Clear** button in Settings with live file count & size).
  - Exports are HiDPI-crisp up to `2400px` max edge so files stay sharp for vision models without bloating your disk.
- **Native-Feeling & Lightweight**
  - Lives quietly in your macOS menu bar / Windows system tray when idle.
  - Automatic Light & Dark mode following OS appearance with an instant 1-click toggle.

---

## Keyboard Shortcuts

| Action | macOS | Windows |
| --- | --- | --- |
| Capture Screen Region (Global) | `⌘ ⇧ 2` | `Ctrl + Shift + 2` |
| Paste Screenshot | `⌘ V` | `Ctrl + V` |
| Pin / Box / Arrow / Blur | `1` / `2` / `3` / `4` | `1` / `2` / `3` / `4` |
| Undo / Redo | `⌘ Z` / `⌘ ⇧ Z` | `Ctrl + Z` / `Ctrl + Shift + Z` |
| Zoom Fit | `⌘ 0` | `Ctrl + 0` |
| Delete Selected Annotation | `Delete` / `Backspace` | `Delete` / `Backspace` |
| **Copy Prompt for AI** (Auto-Save + Copy) | `⌘ ↵` | `Ctrl + Enter` |
| Copy Annotated PNG to Clipboard | `⌘ ⇧ C` | `Ctrl + Shift + C` |
| Save PNG… | `⌘ S` | `Ctrl + S` |

---

## Install

### macOS (Homebrew — recommended)

```bash
brew install --cask andreedyson/tap/pinsnap
```

> **Unsigned open-source build:** If macOS Gatekeeper blocks launch, run `xattr -dr com.apple.quarantine /Applications/PinSnap.app` (or install with `brew install --cask --no-quarantine andreedyson/tap/pinsnap`).

You can also download the latest `.dmg` directly from [GitHub Releases](https://github.com/andreedyson/pinsnap/releases/latest).

---

## Getting Started (Build from Source)

Requires **Node.js 22+** and **pnpm 10+**.

```bash
# 1. Clone & install dependencies
git clone https://github.com/andreedyson/pinsnap.git
cd pinsnap
pnpm install

# 2. Run typecheck & unit tests
pnpm typecheck
pnpm test

# 3. Build renderer + Electron main/preload
pnpm build
```

### Package Installers

Requires **Rust** (`rustup`) in addition to Node 22+ and pnpm 10+.

```bash
# macOS (.app + .dmg, ~8.6 MB app bundle)
pnpm tauri build --bundles dmg

# Windows (NSIS installer .exe)
pnpm tauri build --bundles nsis

# Regenerate all platform icons (.icns, .ico, tray PNGs) from assets/icon.svg
pnpm build:icons
```

### Automated Cross-Platform Releases

Tagging a release triggers [`.github/workflows/release.yml`](.github/workflows/release.yml) on both `macos-latest` and `windows-latest`, building and attaching `.dmg` + Windows `.exe` installers to the GitHub Release automatically:

```bash
git tag v1.0.0
git push origin v1.0.0
```

---

## macOS Permissions Note

- **Screen Recording:** On first use of `⌘⇧2`, macOS will prompt you to allow **Screen & System Audio Recording** for PinSnap (*System Settings → Privacy & Security → Screen & System Audio Recording*). Clipboard paste (`⌘V`), drag-and-drop, and folder watching work immediately without Screen Recording permission.
- **Unsigned Local Builds:** If you build locally without an Apple Developer certificate and macOS Gatekeeper warns on first open, right-click `PinSnap.app` → **Open**, or run `xattr -cr /Applications/PinSnap.app`.

---

## Tech Stack

- **Desktop:** Tauri v2 (Rust) — **~8.6 MB** macOS `.app` bundle (uses native WKWebView / WebView2, zero bundled Chromium)
- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide Icons
- **OCR:** Precompiled 65 KB native Apple Vision binary on macOS (~0.25s) & native Windows OCR, with Markdown formatting
- **Testing:** Vitest (24 unit tests covering prompt formatting, pin renumbering, crop remapping, Markdown OCR, watcher filtering, and export retention)

---

## License

[MIT](LICENSE)
