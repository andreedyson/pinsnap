import {
  app,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  Tray,
} from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { IMAGE_PATH_PLACEHOLDER } from '../shared/prompt';
import { selectExportsToPrune } from '../shared/retention';
import type { AppSettings, RecentCapture, StorageStats } from '../shared/types';
import {
  completeRegionCapture,
  readImageDocumentFromPath,
  startScreenCapture,
} from './capture';
import { extractTextFromImageBuffer } from './ocr';
import { loadSettings, saveSettings } from './settings';
import { startScreenshotWatcher, stopScreenshotWatcher } from './watcher';
import {
  closeToastWindow,
  ensureMainWindow,
  getAssetPath,
  getMainWindow,
  sendImageToMainWindow,
  setQuitting,
} from './windows';

let tray: Tray | null = null;
let currentRegisteredHotkey: string | null = null;

function formatTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '-',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('');
}

function dataUrlToBuffer(dataUrl: string): Buffer {
  const base64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');
  return Buffer.from(base64, 'base64');
}

function getManagedExports(saveFolder: string) {
  if (!saveFolder || !fs.existsSync(saveFolder)) return [];
  try {
    const names = fs.readdirSync(saveFolder);
    const results: { name: string; fullPath: string; mtimeMs: number; sizeBytes: number }[] = [];
    for (const name of names) {
      if (!/^pinsnap-\d{8}-\d{6}(?:-[a-z0-9]+)?\.png$/i.test(name)) continue;
      const fullPath = path.join(saveFolder, name);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          results.push({ name, fullPath, mtimeMs: stat.mtimeMs, sizeBytes: stat.size });
        }
      } catch {
        // Skip vanished files
      }
    }
    return results;
  } catch {
    return [];
  }
}

function pruneSavedExports(settings: AppSettings): number {
  const entries = getManagedExports(settings.saveFolder);
  const toDelete = selectExportsToPrune(entries, settings.maxSavedExports);
  let removed = 0;
  for (const name of toDelete) {
    try {
      fs.rmSync(path.join(settings.saveFolder, name), { force: true });
      removed += 1;
    } catch {
      // Ignore delete failures
    }
  }
  return removed;
}

function getStorageStats(saveFolder: string): StorageStats {
  const entries = getManagedExports(saveFolder);
  const totalBytes = entries.reduce((sum, e) => sum + e.sizeBytes, 0);
  return { count: entries.length, totalBytes };
}

function cleanupStaleTempCaptures(): void {
  try {
    const tmpDir = os.tmpdir();
    for (const name of fs.readdirSync(tmpDir)) {
      if (name.startsWith('pinsnap-capture-') && name.endsWith('.png')) {
        fs.rmSync(path.join(tmpDir, name), { force: true });
      }
    }
  } catch {
    // Ignore tmp cleanup errors
  }
}

function registerHotkey(accelerator: string): void {
  if (currentRegisteredHotkey) {
    try {
      globalShortcut.unregister(currentRegisteredHotkey);
    } catch {
      // Ignore unregister errors
    }
    currentRegisteredHotkey = null;
  }

  if (!accelerator) return;
  try {
    const ok = globalShortcut.register(accelerator, () => {
      void startScreenCapture();
    });
    if (ok) {
      currentRegisteredHotkey = accelerator;
    } else {
      console.warn(`[PinSnap] Could not register global shortcut: ${accelerator}`);
    }
  } catch (err) {
    console.warn(`[PinSnap] Invalid global shortcut "${accelerator}":`, err);
  }
}

function pasteClipboardToMain(): void {
  const img = clipboard.readImage();
  if (img.isEmpty()) {
    ensureMainWindow(true);
    return;
  }
  const { width, height } = img.getSize();
  sendImageToMainWindow({
    dataUrl: img.toDataURL(),
    width,
    height,
    sourceLabel: 'Clipboard',
  });
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const settings = loadSettings();
  const isMac = process.platform === 'darwin';
  const shortcutHint = settings.hotkey
    .replace('CommandOrControl', isMac ? '⌘' : 'Ctrl')
    .replace(/\+/g, isMac ? '' : '+');

  const menu = Menu.buildFromTemplate([
    {
      label: `Capture Region (${shortcutHint})`,
      click: () => void startScreenCapture(),
    },
    {
      label: 'Open PinSnap',
      click: () => ensureMainWindow(true),
    },
    {
      label: 'Paste from Clipboard',
      click: () => pasteClipboardToMain(),
    },
    { type: 'separator' },
    {
      label: 'Watch Screenshot Folder',
      type: 'checkbox',
      checked: settings.watchScreenshots,
      click: (item) => {
        const next = saveSettings({ watchScreenshots: item.checked });
        startScreenshotWatcher(next);
        rebuildTrayMenu();
      },
    },
    {
      label: 'Settings…',
      click: () => {
        const win = ensureMainWindow(true);
        const send = () => {
          if (!win.isDestroyed()) win.webContents.send('pinsnap:open-settings');
        };
        if (win.webContents.isLoading()) {
          win.webContents.once('did-finish-load', send);
        } else {
          send();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit PinSnap',
      click: () => {
        setQuitting(true);
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
}

function createTray(): void {
  const isMac = process.platform === 'darwin';
  const iconFile = isMac ? 'trayTemplate.png' : 'tray-win.png';
  const iconPath = getAssetPath(iconFile);
  let trayIcon = nativeImage.createFromPath(iconPath);
  if (isMac) {
    trayIcon.setTemplateImage(true);
  } else {
    trayIcon = trayIcon.resize({ width: 16, height: 16 });
  }

  tray = new Tray(trayIcon);
  tray.setToolTip('PinSnap — Screenshot-to-Prompt Annotator');
  rebuildTrayMenu();

  if (!isMac) {
    tray.on('click', () => ensureMainWindow(true));
  }
}

function setupIpcHandlers(): void {
  ipcMain.handle('settings:get', () => loadSettings());

  ipcMain.handle('settings:update', (_event, patch: Partial<AppSettings>) => {
    const prev = loadSettings();
    const next = saveSettings(patch);
    if (patch.hotkey !== undefined && patch.hotkey !== prev.hotkey) {
      registerHotkey(next.hotkey);
    }
    if (
      patch.watchScreenshots !== undefined ||
      patch.screenshotFolder !== undefined ||
      patch.saveFolder !== undefined
    ) {
      startScreenshotWatcher(next);
    }
    if (patch.maxSavedExports !== undefined || patch.saveFolder !== undefined) {
      pruneSavedExports(next);
    }
    if (patch.openAtLogin !== undefined && app.isPackaged) {
      try {
        app.setLoginItemSettings({ openAtLogin: next.openAtLogin });
      } catch {
        // Ignore OS login-item permission errors
      }
    }
    rebuildTrayMenu();
    return next;
  });

  ipcMain.handle('storage:stats', () => {
    const settings = loadSettings();
    return getStorageStats(settings.saveFolder);
  });

  ipcMain.handle('storage:clear-exports', () => {
    const settings = loadSettings();
    const entries = getManagedExports(settings.saveFolder);
    let removed = 0;
    for (const entry of entries) {
      try {
        fs.rmSync(entry.fullPath, { force: true });
        removed += 1;
      } catch {
        // Ignore individual delete errors
      }
    }
    return { removed, stats: getStorageStats(settings.saveFolder) };
  });

  ipcMain.handle('captures:recent', (_event, limit = 5): RecentCapture[] => {
    const settings = loadSettings();
    const entries = getManagedExports(settings.saveFolder)
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, Math.max(1, Math.min(10, limit)));

    const results: RecentCapture[] = [];
    for (const entry of entries) {
      try {
        const img = nativeImage.createFromPath(entry.fullPath);
        if (img.isEmpty()) continue;
        const previewDataUrl = img.resize({ width: 220, quality: 'good' }).toDataURL();
        results.push({
          filePath: entry.fullPath,
          fileName: entry.name,
          previewDataUrl,
          mtimeMs: entry.mtimeMs,
        });
      } catch {
        // Skip unreadable files
      }
    }
    return results;
  });

  ipcMain.handle('ocr:extract', async (_event, dataUrl: string) => {
    const buf = dataUrlToBuffer(dataUrl);
    const res = await extractTextFromImageBuffer(buf);
    if (res.ok && res.text) {
      clipboard.writeText(res.text);
    }
    return res;
  });

  ipcMain.handle('dialog:select-folder', async (_event, defaultPath?: string) => {
    const win = getMainWindow();
    const options: Electron.OpenDialogOptions = {
      defaultPath,
      properties: ['openDirectory', 'createDirectory'],
    };
    const res = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('capture:start', async () => startScreenCapture());

  ipcMain.handle(
    'capture:complete',
    (_event, rect: { x: number; y: number; width: number; height: number } | null) => {
      completeRegionCapture(rect);
    },
  );

  ipcMain.handle('clipboard:copy-image', (_event, dataUrl: string) => {
    const img = nativeImage.createFromDataURL(dataUrl);
    clipboard.writeImage(img);
    return { ok: true };
  });

  ipcMain.handle('clipboard:copy-text', (_event, text: string) => {
    clipboard.writeText(text);
    return { ok: true };
  });

  ipcMain.handle(
    'export:save-auto-and-copy-prompt',
    (_event, payload: { dataUrl: string; promptTemplate: string }) => {
      try {
        const settings = loadSettings();
        fs.mkdirSync(settings.saveFolder, { recursive: true });
        const fileName = `pinsnap-${formatTimestamp()}.png`;
        const filePath = path.join(settings.saveFolder, fileName);
        fs.writeFileSync(filePath, dataUrlToBuffer(payload.dataUrl));
        pruneSavedExports(settings);

        const finalPrompt = payload.promptTemplate.includes(IMAGE_PATH_PLACEHOLDER)
          ? payload.promptTemplate.replaceAll(IMAGE_PATH_PLACEHOLDER, filePath)
          : `${payload.promptTemplate}\n\nScreenshot: \`${filePath}\``;

        clipboard.writeText(finalPrompt);
        return { ok: true, filePath, finalPrompt };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to save annotated PNG',
        };
      }
    },
  );

  ipcMain.handle('export:save-dialog', async (_event, dataUrl: string) => {
    const win = getMainWindow();
    const settings = loadSettings();
    fs.mkdirSync(settings.saveFolder, { recursive: true });
    const defaultPath = path.join(settings.saveFolder, `pinsnap-${formatTimestamp()}.png`);

    const saveOptions: Electron.SaveDialogOptions = {
      title: 'Save Annotated Screenshot',
      defaultPath,
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    };
    const res = win
      ? await dialog.showSaveDialog(win, saveOptions)
      : await dialog.showSaveDialog(saveOptions);

    if (res.canceled || !res.filePath) {
      return { ok: false, canceled: true };
    }

    try {
      fs.writeFileSync(res.filePath, dataUrlToBuffer(dataUrl));
      return { ok: true, filePath: res.filePath };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to write file',
      };
    }
  });

  ipcMain.handle('file:read-image', (_event, filePath: string) => {
    return readImageDocumentFromPath(filePath);
  });

  ipcMain.handle('toast:annotate', (_event, filePath: string) => {
    closeToastWindow();
    const doc = readImageDocumentFromPath(filePath);
    if (doc) {
      sendImageToMainWindow(doc);
    } else {
      ensureMainWindow(true);
    }
  });

  ipcMain.handle('toast:dismiss', () => {
    closeToastWindow();
  });

  ipcMain.handle('window:set-always-on-top', (_event, enabled: boolean) => {
    const win = getMainWindow();
    if (!win) return false;
    win.setAlwaysOnTop(Boolean(enabled), 'floating');
    return win.isAlwaysOnTop();
  });

  ipcMain.handle('window:minimize', () => {
    getMainWindow()?.minimize();
  });

  ipcMain.handle('window:maximize-toggle', () => {
    const win = getMainWindow();
    if (!win) return;
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  });

  ipcMain.handle('window:close', () => {
    getMainWindow()?.close();
  });
}

// Single-instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    ensureMainWindow(true);
  });

  app.whenReady().then(() => {
    setupIpcHandlers();
    createTray();

    const settings = loadSettings();
    cleanupStaleTempCaptures();
    pruneSavedExports(settings);
    registerHotkey(settings.hotkey);
    startScreenshotWatcher(settings);

    ensureMainWindow(true);

    app.on('activate', () => {
      ensureMainWindow(true);
    });
  });

  app.on('before-quit', () => {
    setQuitting(true);
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    stopScreenshotWatcher();
  });

  app.on('window-all-closed', () => {
    // Keep resident in menu bar / system tray until explicitly quit
  });
}
