import type { OcrBlock } from './ocrMarkdown';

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

export type StrokeSize = 's' | 'm' | 'l';
export type BoxFill = 'tint' | 'none';
export type RedactStyle = 'solid' | 'blur' | 'pixel';
export type RedactColor = '#1E293B' | '#09090B' | '#F8FAFC' | '#F43F5E';

export const REDACT_COLORS: { id: RedactColor; name: string }[] = [
  { id: '#1E293B', name: 'Slate' },
  { id: '#09090B', name: 'Black' },
  { id: '#F8FAFC', name: 'White' },
  { id: '#F43F5E', name: 'Coral' },
];

export type SpotlightDim = 'light' | 'medium' | 'heavy';

export const SPOTLIGHT_DIM_ALPHA: Record<SpotlightDim, number> = {
  light: 0.48,
  medium: 0.74,
  heavy: 0.88,
};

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
  /** Default: m */
  stroke?: StrokeSize;
  /** Default: tint */
  fill?: BoxFill;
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
  /** Default: m */
  stroke?: StrokeSize;
  /** Default: false (solid) */
  dashed?: boolean;
}

export interface BlurAnnotation {
  id: string;
  kind: 'blur';
  /** Normalized 0..1 rectangle */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Default: solid */
  style?: RedactStyle;
  /** Fill color when style is solid (default: #1E293B) */
  color?: RedactColor;
  /** Added by the automatic secret check */
  auto?: boolean;
}

export interface SpotlightAnnotation {
  id: string;
  kind: 'spotlight';
  /** Normalized 0..1 illuminated rectangle */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Default: medium */
  dim?: SpotlightDim;
  /** Default: true */
  border?: boolean;
}

export type TextLook = 'filled' | 'light' | 'plain';
export type TextSize = 's' | 'm' | 'l';

export interface TextStyle {
  color: AccentColor;
  look: TextLook;
  size: TextSize;
}

export interface TextAnnotation {
  id: string;
  kind: 'text';
  /** Normalized 0..1 anchor */
  x: number;
  y: number;
  text: string;
  color: AccentColor;
  /** Default: filled */
  look?: TextLook;
  /** Default: m */
  size?: TextSize;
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
  /** Captures the last area again and compares it with the previous shot */
  recaptureHotkey: string;
  /** Check every new image for secrets and cover them */
  autoRedact: boolean;
  /** Keep recent captures so they can be reopened */
  keepHistory: boolean;
}

export interface StorageStats {
  count: number;
  totalBytes: number;
}

export interface HistoryItem {
  id: string;
  title: string;
  previewDataUrl: string;
  createdMs: number;
}

export interface HistorySave {
  /** Screenshot with redactions already painted in */
  image: string;
  thumbnail: string;
  meta: { title: string; annotations: Annotation[]; instruction: string };
}

export interface EditorPayload {
  doc: ImageDocument;
  annotations: Annotation[];
  instruction: string;
  historyId: string | null;
  /** True when the image was already checked for secrets */
  scanned: boolean;
  /** The earlier shot of the same area, for a before/after comparison */
  before: ImageDocument | null;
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

  // Capture history
  historyCreate: (save: HistorySave) => Promise<string>;
  historyUpdate: (id: string, save: HistorySave) => Promise<void>;
  historyList: () => Promise<HistoryItem[]>;
  historyOpen: (id: string) => Promise<EditorPayload>;
  historyDelete: (id: string) => Promise<void>;
  historyClear: () => Promise<void>;

  /** Text with per-word positions, for the secret check */
  detectTextBlocks: (dataUrl: string) => Promise<OcrBlock[]>;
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

  // Quick bar (called from the bar's own window)
  quickCaptureGet: () => Promise<ImageDocument | null>;
  quickCaptureAnnotate: (payload: {
    annotations: Annotation[];
    historyId: string | null;
    scanned: boolean;
  }) => Promise<void>;
  quickCaptureClose: (restoreFocus: boolean) => Promise<void>;
  onQuickRetire: (cb: () => void) => () => void;

  // Toast actions
  annotateToastFile: (filePath: string) => Promise<void>;
  dismissToast: () => Promise<void>;

  // Window controls
  setAlwaysOnTop: (enabled: boolean) => Promise<boolean>;
  windowMinimize: () => Promise<void>;
  windowMaximizeToggle: () => Promise<void>;
  windowClose: () => Promise<void>;

  // Events from main
  onImageLoaded: (cb: (payload: EditorPayload) => void) => () => void;
  onCaptureError: (cb: (error: string) => void) => () => void;
  onCaptureOverlayData: (cb: (payload: CaptureSourcePayload) => void) => () => void;
  onToastPayload: (cb: (payload: ToastPayload) => void) => () => void;
  onOpenSettings: (cb: () => void) => () => void;
}
