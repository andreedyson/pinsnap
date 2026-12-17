import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppSettings,
  CaptureSourcePayload,
  ImageDocument,
  PinSnapAPI,
  ToastPayload,
} from '../shared/types';

const api: PinSnapAPI = {
  platform: process.platform,

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch: Partial<AppSettings>) => ipcRenderer.invoke('settings:update', patch),
  selectFolder: (defaultPath?: string) => ipcRenderer.invoke('dialog:select-folder', defaultPath),
  getStorageStats: () => ipcRenderer.invoke('storage:stats'),
  clearSavedExports: () => ipcRenderer.invoke('storage:clear-exports'),
  getRecentCaptures: (limit?: number) => ipcRenderer.invoke('captures:recent', limit),
  extractTextOcr: (dataUrl: string) => ipcRenderer.invoke('ocr:extract', dataUrl),

  captureScreen: () => ipcRenderer.invoke('capture:start'),
  completeRegionCapture: (rect) => ipcRenderer.invoke('capture:complete', rect),

  copyImageDataUrl: (dataUrl: string) => ipcRenderer.invoke('clipboard:copy-image', dataUrl),
  copyText: (text: string) => ipcRenderer.invoke('clipboard:copy-text', text),
  saveAutoAndCopyPrompt: (payload) =>
    ipcRenderer.invoke('export:save-auto-and-copy-prompt', payload),
  savePngDialog: (dataUrl: string) => ipcRenderer.invoke('export:save-dialog', dataUrl),
  readImageFile: (filePath: string) => ipcRenderer.invoke('file:read-image', filePath),

  annotateToastFile: (filePath: string) => ipcRenderer.invoke('toast:annotate', filePath),
  dismissToast: () => ipcRenderer.invoke('toast:dismiss'),

  setAlwaysOnTop: (enabled: boolean) => ipcRenderer.invoke('window:set-always-on-top', enabled),
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowMaximizeToggle: () => ipcRenderer.invoke('window:maximize-toggle'),
  windowClose: () => ipcRenderer.invoke('window:close'),

  onImageLoaded: (cb: (doc: ImageDocument) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, doc: ImageDocument) => cb(doc);
    ipcRenderer.on('pinsnap:image-loaded', listener);
    return () => ipcRenderer.removeListener('pinsnap:image-loaded', listener);
  },

  onCaptureOverlayData: (cb: (payload: CaptureSourcePayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: CaptureSourcePayload) =>
      cb(payload);
    ipcRenderer.on('pinsnap:capture-overlay-data', listener);
    return () => ipcRenderer.removeListener('pinsnap:capture-overlay-data', listener);
  },

  onToastPayload: (cb: (payload: ToastPayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: ToastPayload) => cb(payload);
    ipcRenderer.on('pinsnap:toast-payload', listener);
    return () => ipcRenderer.removeListener('pinsnap:toast-payload', listener);
  },

  onOpenSettings: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('pinsnap:open-settings', listener);
    return () => ipcRenderer.removeListener('pinsnap:open-settings', listener);
  },
};

contextBridge.exposeInMainWorld('pinsnap', api);
