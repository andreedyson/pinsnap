import { app, BrowserWindow, screen } from 'electron';
import path from 'node:path';
import type { CaptureSourcePayload, ImageDocument, ToastPayload } from '../shared/types';

let mainWindow: BrowserWindow | null = null;
let toastWindow: BrowserWindow | null = null;
let toastTimer: NodeJS.Timeout | null = null;
let captureOverlayWindow: BrowserWindow | null = null;
let isQuitting = false;

export function setQuitting(quitting: boolean): void {
  isQuitting = quitting;
}

function getPreloadPath(): string {
  return path.join(__dirname, '../preload/index.js');
}

function getRendererUrl(hash: 'annotator' | 'capture' | 'toast'): string {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    return `${devUrl.replace(/\/$/, '')}/#${hash}`;
  }
  const indexHtml = path.join(__dirname, '../../dist/index.html');
  return `file://${indexHtml}#${hash}`;
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
}

export function ensureMainWindow(show = true): BrowserWindow {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (show) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
    return mainWindow;
  }

  const isMac = process.platform === 'darwin';
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 920,
    minHeight: 620,
    show: false,
    title: 'PinSnap',
    backgroundColor: '#0F1117',
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac ? { trafficLightPosition: { x: 14, y: 14 } } : {}),
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (show && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && mainWindow && !mainWindow.isDestroyed()) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(getRendererUrl('annotator'));
  return mainWindow;
}

export function sendImageToMainWindow(doc: ImageDocument): void {
  const win = ensureMainWindow(true);
  const send = () => {
    if (!win.isDestroyed()) {
      win.webContents.send('pinsnap:image-loaded', doc);
      win.show();
      win.focus();
    }
  };

  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', send);
  } else {
    send();
  }
}

export function closeToastWindow(): void {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  if (toastWindow && !toastWindow.isDestroyed()) {
    toastWindow.close();
  }
  toastWindow = null;
}

export function showScreenshotToast(payload: ToastPayload): void {
  closeToastWindow();

  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.workArea;
  const toastWidth = 356;
  const toastHeight = 104;

  toastWindow = new BrowserWindow({
    width: toastWidth,
    height: toastHeight,
    x: Math.round(x + width - toastWidth - 16),
    y: Math.round(y + height - toastHeight - 16),
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: true,
    show: false,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  toastWindow.setAlwaysOnTop(true, 'floating');

  toastWindow.webContents.once('did-finish-load', () => {
    if (!toastWindow || toastWindow.isDestroyed()) return;
    toastWindow.webContents.send('pinsnap:toast-payload', payload);
    toastWindow.showInactive();
  });

  toastWindow.on('closed', () => {
    toastWindow = null;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
  });

  void toastWindow.loadURL(getRendererUrl('toast'));

  toastTimer = setTimeout(() => {
    closeToastWindow();
  }, 5500);
}

export function closeCaptureOverlay(): void {
  if (captureOverlayWindow && !captureOverlayWindow.isDestroyed()) {
    captureOverlayWindow.close();
  }
  captureOverlayWindow = null;
}

export function openCaptureOverlay(payload: CaptureSourcePayload): void {
  closeCaptureOverlay();

  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.bounds;

  captureOverlayWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    fullscreenable: false,
    enableLargerThanScreen: true,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  captureOverlayWindow.setAlwaysOnTop(true, 'screen-saver');

  captureOverlayWindow.webContents.once('did-finish-load', () => {
    if (!captureOverlayWindow || captureOverlayWindow.isDestroyed()) return;
    captureOverlayWindow.webContents.send('pinsnap:capture-overlay-data', payload);
    captureOverlayWindow.show();
    captureOverlayWindow.focus();
  });

  captureOverlayWindow.on('closed', () => {
    captureOverlayWindow = null;
  });

  void captureOverlayWindow.loadURL(getRendererUrl('capture'));
}

export function getAssetPath(...segments: string[]): string {
  const base = app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar', 'assets')
    : path.join(__dirname, '../../assets');
  return path.join(base, ...segments);
}
