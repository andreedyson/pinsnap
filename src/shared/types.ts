export type ToolType =
  | 'pin'
  | 'box'
  | 'arrow'
  | 'blur'
  | 'spotlight'
  | 'crop'
  | 'text'
  | 'eyedropper';

export type AccentColor = '#F43F5E' | '#6366F1' | '#F59E0B' | '#10B981';

export const ACCENT_COLORS: { id: AccentColor; name: string }[] = [
  { id: '#F43F5E', name: 'Coral' },
  { id: '#6366F1', name: 'Indigo' },
  { id: '#F59E0B', name: 'Amber' },
  { id: '#10B981', name: 'Emerald' },
];

export type PromptFormat = 'agent' | 'bullets' | 'compact';

export interface PinAnnotation {
  id: string;
  kind: 'pin';
  number: number;
  /** Normalized 0..1 coordinates relative to image dimensions */
  x: number;
  y: number;
  color: AccentColor;
  note: string;
}

export interface BoxAnnotation {
  id: string;
  kind: 'box';
  /** Normalized 0..1 top-left & dimensions */
  x: number;
  y: number;
  width: number;
  height: number;
  color: AccentColor;
  /** Optional linked pin number */
  pinNumber?: number;
  note?: string;
}

export interface ArrowAnnotation {
  id: string;
  kind: 'arrow';
  /** Normalized 0..1 start and end */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: AccentColor;
}

export interface BlurAnnotation {
  id: string;
  kind: 'blur';
  /** Normalized 0..1 rectangle */
  x: number;
  y: number;
  width: number;
  height: number;
  intensity: number;
}

export interface SpotlightAnnotation {
  id: string;
  kind: 'spotlight';
  /** Normalized 0..1 illuminated rectangle */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TextAnnotation {
  id: string;
  kind: 'text';
  /** Normalized 0..1 anchor */
  x: number;
  y: number;
  text: string;
  color: AccentColor;
}

export type Annotation =
  | PinAnnotation
  | BoxAnnotation
  | ArrowAnnotation
  | BlurAnnotation
  | SpotlightAnnotation
  | TextAnnotation;

export interface ImageDocument {
  dataUrl: string;
  width: number;
  height: number;
  sourceLabel?: string;
  sourcePath?: string;
}

export interface AppSettings {
  hotkey: string;
  watchScreenshots: boolean;
  screenshotFolder: string;
  defaultPromptFormat: PromptFormat;
  theme: 'system' | 'light' | 'dark';
  saveFolder: string;
  /** Maximum number of auto-saved pinsnap-*.png files to keep (0 = unlimited) */
  maxSavedExports: number;
  /** Automatically launch PinSnap in the menu bar / tray on OS login */
  openAtLogin: boolean;
}

export interface StorageStats {
  count: number;
  totalBytes: number;
}

export interface RecentCapture {
  filePath: string;
  fileName: string;
  previewDataUrl: string;
  mtimeMs: number;
}

export interface OcrResult {
  ok: boolean;
  text?: string;
  error?: string;
}

export const PROMPT_PRESETS: { id: string; label: string; instruction: string }[] = [
  {
    id: 'layout',
    label: 'Fix Layout',
    instruction: 'Polish spacing, alignment, and visual hierarchy on this screen.',
  },
  {
    id: 'match',
    label: 'Match Design',
    instruction: 'Match the visual styling, typography, and layout of the reference.',
  },
  {
    id: 'debug',
    label: 'Debug Error',
    instruction: 'Diagnose and fix the bug or visual glitch highlighted in this screenshot.',
  },
  {
    id: 'copy',
    label: 'Copy & UX',
    instruction: 'Improve clarity, copy, and usability for the pinned elements.',
  },
];

export interface ToastPayload {
  filePath: string;
  fileName: string;
  previewDataUrl: string;
}

export interface CaptureSourcePayload {
  dataUrl: string;
  screenWidth: number;
  screenHeight: number;
  scaleFactor: number;
}

export interface SaveResult {
  ok: boolean;
  filePath?: string;
  canceled?: boolean;
  error?: string;
}

export interface PinSnapAPI {
  platform: NodeJS.Platform;
  getSettings: () => Promise<AppSettings>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  selectFolder: (defaultPath?: string) => Promise<string | null>;
  getStorageStats: () => Promise<StorageStats>;
  clearSavedExports: () => Promise<{ removed: number; stats: StorageStats }>;
  deleteSavedFile: (filePath: string) => Promise<{ ok: boolean }>;
  getRecentCaptures: (limit?: number) => Promise<RecentCapture[]>;
  extractTextOcr: (dataUrl: string) => Promise<OcrResult>;

  captureScreen: () => Promise<{ ok: boolean; error?: string; canceled?: boolean }>;
  openScreenRecordingSettings: () => Promise<void>;
  completeRegionCapture: (rect: { x: number; y: number; width: number; height: number } | null) => Promise<void>;

  copyImageDataUrl: (dataUrl: string) => Promise<{ ok: boolean }>;
  copyText: (text: string) => Promise<{ ok: boolean }>;
  saveAutoAndCopyPrompt: (payload: {
    dataUrl: string;
    promptTemplate: string;
  }) => Promise<SaveResult & { finalPrompt?: string }>;
  savePngDialog: (dataUrl: string) => Promise<SaveResult>;
  readImageFile: (filePath: string) => Promise<ImageDocument | null>;

  // Toast actions
  annotateToastFile: (filePath: string) => Promise<void>;
  dismissToast: () => Promise<void>;

  // Window controls
  setAlwaysOnTop: (enabled: boolean) => Promise<boolean>;
  windowMinimize: () => Promise<void>;
  windowMaximizeToggle: () => Promise<void>;
  windowClose: () => Promise<void>;

  // Events from main
  onImageLoaded: (cb: (doc: ImageDocument) => void) => () => void;
  onCaptureError: (cb: (error: string) => void) => () => void;
  onCaptureOverlayData: (cb: (payload: CaptureSourcePayload) => void) => () => void;
  onToastPayload: (cb: (payload: ToastPayload) => void) => () => void;
  onOpenSettings: (cb: () => void) => () => void;
}
