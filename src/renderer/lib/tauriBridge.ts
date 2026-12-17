import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  formatOcrBlocksToMarkdown,
  formatPlainOcrToMarkdown,
  type OcrBlock,
} from '@shared/ocrMarkdown';
import type {
  AppSettings,
  CaptureSourcePayload,
  EditorPayload,
  HistoryItem,
  ImageDocument,
  OcrResult,
  PinSnapAPI,
  SaveResult,
  StorageStats,
  ToastPayload,
} from '@shared/types';

function detectPlatform(): NodeJS.Platform {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('mac')) return 'darwin';
  if (ua.includes('win')) return 'win32';
  return 'linux';
}

function subscribeEvent<T>(eventName: string, cb: (payload: T) => void): () => void {
  let unlistenFn: (() => void) | null = null;
  let cancelled = false;

  void listen<T>(eventName, (event) => {
    if (!cancelled) cb(event.payload);
  }).then((fn) => {
    if (cancelled) {
      fn();
    } else {
      unlistenFn = fn;
    }
  });

  return () => {
    cancelled = true;
    unlistenFn?.();
  };
}

export function installTauriBridge(): void {
  if (typeof window === 'undefined' || window.pinsnap) return;

  const api: PinSnapAPI = {
    platform: detectPlatform(),

    getSettings: () => invoke<AppSettings>('settings_get'),
    updateSettings: (patch) => invoke<AppSettings>('settings_update', { patch }),
    selectFolder: (defaultPath) =>
      invoke<string | null>('select_folder', { defaultPath: defaultPath ?? null }),

    getStorageStats: () => invoke<StorageStats>('get_storage_stats'),
    clearSavedExports: () =>
      invoke<{ removed: number; stats: StorageStats }>('clear_saved_exports'),
    deleteSavedFile: (filePath) => invoke<{ ok: boolean }>('delete_saved_file', { filePath }),

    historyCreate: (save) => invoke<string>('history_create', { ...save }),
    historyUpdate: (id, save) => invoke<void>('history_update', { id, ...save }),
    historyList: () => invoke<HistoryItem[]>('history_list'),
    historyOpen: (id) => invoke<EditorPayload>('history_open', { id }),
    historyDelete: (id) => invoke<void>('history_delete', { id }),
    historyClear: () => invoke<void>('history_clear'),

    detectTextBlocks: async (dataUrl) => {
      const res = await invoke<{ ok: boolean; raw?: string | null; error?: string | null }>(
        'extract_text_ocr',
        { dataUrl, words: true },
      );
      if (!res.ok) throw new Error(res.error ?? 'Text detection failed');
      return JSON.parse(res.raw ?? '') as OcrBlock[];
    },

    extractTextOcr: async (dataUrl: string): Promise<OcrResult> => {
      const res = await invoke<{
        ok: boolean;
        raw?: string | null;
        isJson: boolean;
        error?: string | null;
      }>('extract_text_ocr', { dataUrl });

      if (!res.ok) {
        return { ok: false, error: res.error ?? 'OCR failed' };
      }

      const raw = res.raw ?? '';
      let formatted = raw;
      if (res.isJson && raw.startsWith('[')) {
        try {
          const blocks = JSON.parse(raw) as OcrBlock[];
          formatted = formatOcrBlocksToMarkdown(blocks);
        } catch {
          formatted = formatPlainOcrToMarkdown(raw);
        }
      } else {
        formatted = formatPlainOcrToMarkdown(raw);
      }

      if (formatted) {
        await invoke('copy_text', { text: formatted });
      }
      return { ok: true, text: formatted };
    },

    captureScreen: () =>
      invoke<{ ok: boolean; error?: string; canceled?: boolean }>('capture_screen'),
    openScreenRecordingSettings: () => invoke<void>('open_screen_recording_settings'),
    completeRegionCapture: async () => {},

    copyImageDataUrl: (dataUrl) => invoke<{ ok: boolean }>('copy_image_data_url', { dataUrl }),
    copyText: (text) => invoke<{ ok: boolean }>('copy_text', { text }),
    saveAutoAndCopyPrompt: (payload) =>
      invoke<SaveResult & { finalPrompt?: string }>('save_auto_and_copy_prompt', {
        dataUrl: payload.dataUrl,
        promptTemplate: payload.promptTemplate,
      }),
    savePngDialog: (dataUrl) => invoke<SaveResult>('save_png_dialog', { dataUrl }),
    readImageFile: (filePath) => invoke<ImageDocument | null>('read_image_file', { filePath }),

    quickCaptureGet: () => invoke<ImageDocument | null>('quick_capture_get'),
    quickCaptureAnnotate: (payload) => invoke<void>('quick_capture_annotate', { ...payload }),
    quickCaptureClose: (restoreFocus) => invoke<void>('quick_capture_close', { restoreFocus }),
    onQuickRetire: (cb) => subscribeEvent<unknown>('pinsnap:quick-retire', () => cb()),

    annotateToastFile: (filePath) => invoke<void>('annotate_toast_file', { filePath }),
    dismissToast: () => invoke<void>('dismiss_toast'),

    setAlwaysOnTop: (enabled) => invoke<boolean>('set_always_on_top', { enabled }),
    windowMinimize: () => invoke<void>('window_minimize'),
    windowMaximizeToggle: () => invoke<void>('window_maximize_toggle'),
    windowClose: () => invoke<void>('window_close'),

    onImageLoaded: (cb) => {
      let fetching = false;
      const pullPending = async () => {
        if (fetching) return;
        fetching = true;
        try {
          const payload = await invoke<EditorPayload | null>('take_pending_capture');
          if (payload) cb(payload);
        } finally {
          fetching = false;
        }
      };

      // Check immediately in case a capture arrived before React mounted
      void pullPending();

      const offReady = subscribeEvent<unknown>('pinsnap:capture-ready', () => {
        void pullPending();
      });
      const onFocus = () => void pullPending();
      window.addEventListener('focus', onFocus);

      return () => {
        offReady();
        window.removeEventListener('focus', onFocus);
      };
    },
    onCaptureError: (cb) => subscribeEvent<string>('pinsnap:capture-error', cb),
    onCaptureOverlayData: (cb) =>
      subscribeEvent<CaptureSourcePayload>('pinsnap:capture-overlay-data', cb),
    onToastPayload: (cb) => subscribeEvent<ToastPayload>('pinsnap:toast-payload', cb),
    onOpenSettings: (cb) => subscribeEvent<unknown>('pinsnap:open-settings', () => cb()),
  };

  window.pinsnap = api;
}
