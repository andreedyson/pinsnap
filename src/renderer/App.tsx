import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import { remapAnnotationsForCrop, type CropRect } from '@shared/crop';
import type { ArrowLine } from '@shared/rects';
import {
  addArrow,
  addBlur,
  addBox,
  addPin,
  addSpotlight,
  addTextLabel,
  createAnnotationId,
  deleteAnnotation,
  movePointAnnotation,
  updateAnnotationNote,
  updateTextLabel,
} from '@shared/pins';
import { buildStructuredPrompt, IMAGE_PATH_PLACEHOLDER } from '@shared/prompt';
import type {
  AccentColor,
  Annotation,
  AppSettings,
  BlurAnnotation,
  BoxFill,
  EditorPayload,
  HistoryItem,
  ImageDocument,
  PromptFormat,
  RedactColor,
  RedactStyle,
  SpotlightDim,
  StrokeSize,
  TextStyle,
  ToolType,
} from '@shared/types';
import { AnnotationCanvas } from './components/AnnotationCanvas';
import { EmptyState } from './components/EmptyState';
import { PromptSidebar } from './components/PromptSidebar';
import { SettingsModal } from './components/SettingsModal';
import { Toolbar } from './components/Toolbar';
import { renderAnnotatedPng } from './lib/exportCanvas';
import { buildHistorySave } from './lib/captureHistory';
import { burnRedactions, composeSideBySide, cropImageDocument } from './lib/imageTransforms';
import { createSampleUiScreenshot } from './lib/sampleScreenshot';
import { scanForSecrets } from './lib/secretScan';

interface CanvasSnapshot {
  doc: ImageDocument | null;
  annotations: Annotation[];
}

interface HistoryState {
  past: CanvasSnapshot[];
  present: CanvasSnapshot;
  future: CanvasSnapshot[];
}

const INITIAL_HISTORY: HistoryState = {
  past: [],
  present: { doc: null, annotations: [] },
  future: [],
};

/** One opened image and the history entry it is saved to. */
interface EditorSession {
  canSave: boolean;
  discarded: boolean;
  historyId: string | null;
  /** What history already holds, to skip saving an entry that was only viewed */
  saved: (CanvasSnapshot & { instruction: string }) | null;
}

const HISTORY_SAVE_DELAY_MS = 700;

const isAutoRedaction = (a: Annotation) => a.kind === 'blur' && Boolean(a.auto);

export function App() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const [preCompare, setPreCompare] = useState<CanvasSnapshot | null>(null);
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);
  const [scan, setScan] = useState<'idle' | 'running' | 'failed'>('idle');
  const [isRunningOcr, setIsRunningOcr] = useState(false);
  const [ocrCopied, setOcrCopied] = useState(false);
  const [isFloating, setIsFloating] = useState(false);
  const [history, setHistory] = useState<HistoryState>(INITIAL_HISTORY);
  const doc = history.present.doc;
  const annotations = history.present.annotations;
  const [activeTool, setActiveTool] = useState<ToolType>('pin');
  const [activeColor, setActiveColor] = useState<AccentColor>('#F43F5E');
  /** Last-used styles per tool, reused for the next annotation */
  const [textStyle, setTextStyle] = useState<Pick<TextStyle, 'look' | 'size'>>({
    look: 'filled',
    size: 'm',
  });
  const [boxStyle, setBoxStyle] = useState<{ stroke: StrokeSize; fill: BoxFill }>({
    stroke: 'm',
    fill: 'tint',
  });
  const [arrowStyle, setArrowStyle] = useState<{ stroke: StrokeSize; dashed: boolean }>({
    stroke: 'm',
    dashed: false,
  });
  const [redactStyle, setRedactStyle] = useState<{ style: RedactStyle; color: RedactColor }>({
    style: 'solid',
    color: '#1E293B',
  });
  const [spotlightStyle, setSpotlightStyle] = useState<{ dim: SpotlightDim; border: boolean }>({
    dim: 'medium',
    border: true,
  });
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [instruction, setInstruction] = useState('');
  const [promptFormat, setPromptFormat] = useState<PromptFormat>('agent');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusRequestId, setFocusRequestId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    id: number;
    text: string;
    tone?: 'ok' | 'err';
  } | null>(
    null,
  );

  const [needsScreenPermission, setNeedsScreenPermission] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const compareFileInputRef = useRef<HTMLInputElement>(null);
  const dragBeforeRef = useRef<CanvasSnapshot | null>(null);
  const settingsRef = useRef<AppSettings | null>(null);
  settingsRef.current = settings;
  const instructionRef = useRef(instruction);
  instructionRef.current = instruction;
  const sessionRef = useRef<EditorSession | null>(null);
  const pendingSaveRef = useRef<(() => void) | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const refreshHistoryItems = useCallback(() => {
    // Wait for saves in progress, so the capture just closed is in the list
    void saveQueueRef.current
      .then(() => window.pinsnap?.historyList())
      .then((items) => items && setHistoryItems(items))
      .catch(() => {});
  }, []);

  const flushHistorySave = useCallback(() => pendingSaveRef.current?.(), []);

  // Captures taken through the quick bar arrive while this window is in the background
  useEffect(() => {
    if (doc) return;
    refreshHistoryItems();
    window.addEventListener('focus', refreshHistoryItems);
    return () => window.removeEventListener('focus', refreshHistoryItems);
  }, [doc, refreshHistoryItems]);

  // Save the open capture to history shortly after each change
  const keepHistory = settings?.keepHistory ?? false;
  useEffect(() => {
    const session = sessionRef.current;
    if (!doc || !session?.canSave || !keepHistory || scan !== 'idle') return;
    const { saved } = session;
    if (
      saved &&
      saved.doc === doc &&
      saved.annotations === annotations &&
      saved.instruction === instruction
    ) {
      return;
    }

    const save = () => {
      if (pendingSaveRef.current !== save) return;
      pendingSaveRef.current = null;
      session.saved = { doc, annotations, instruction };
      saveQueueRef.current = saveQueueRef.current
        .then(async () => {
          if (session.discarded) return;
          const entry = await buildHistorySave(doc, annotations, instruction);
          if (session.historyId) await window.pinsnap?.historyUpdate(session.historyId, entry);
          else session.historyId = (await window.pinsnap?.historyCreate(entry)) ?? null;
        })
        .catch((err) => console.error('Could not save capture history', err));
    };
    pendingSaveRef.current = save;
    const timer = setTimeout(save, HISTORY_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [doc, annotations, instruction, scan, keepHistory]);

  const flashStatus = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    // A fresh id restarts the timer even when the same message repeats
    const id = Date.now() + Math.random();
    setStatusBanner({ id, text, tone });
    setTimeout(() => {
      setStatusBanner((curr) => (curr?.id === id ? null : curr));
    }, 2600);
  }, []);

  // Load initial settings & OS theme sync
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = (pref: AppSettings['theme']) => {
      const dark = pref === 'system' ? media.matches : pref === 'dark';
      setIsDark(dark);
      document.documentElement.classList.toggle('dark', dark);
    };

    void window.pinsnap?.getSettings().then((s) => {
      setSettings(s);
      setPromptFormat(s.defaultPromptFormat);
      applyTheme(s.theme);
    });

    const onMediaChange = () => {
      setSettings((curr) => {
        if (!curr || curr.theme === 'system') {
          const dark = media.matches;
          setIsDark(dark);
          document.documentElement.classList.toggle('dark', dark);
        }
        return curr;
      });
    };

    media.addEventListener('change', onMediaChange);
    return () => media.removeEventListener('change', onMediaChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const openDocument = useCallback(
    async (
      payload: Pick<EditorPayload, 'doc'> &
        Partial<EditorPayload> & { /** false keeps the image out of history */ save?: boolean },
    ) => {
      const { doc: nextDoc, annotations: nextAnnotations = [], before } = payload;
      const historyId = payload.historyId ?? null;
      flushHistorySave();
      pendingSaveRef.current = null;

      const session: EditorSession = {
        canSave: payload.save ?? true,
        discarded: false,
        historyId,
        saved: historyId
          ? {
              doc: nextDoc,
              annotations: nextAnnotations,
              instruction: payload.instruction ?? instructionRef.current,
            }
          : null,
      };
      sessionRef.current = session;
      dragBeforeRef.current = null;
      setPreCompare(null);
      setHistory({
        past: [],
        present: { doc: nextDoc, annotations: nextAnnotations },
        future: [],
      });
      if (payload.instruction !== undefined) setInstruction(payload.instruction);
      setSelectedId(null);
      setHoveredId(null);
      setZoom('fit');
      setActiveTool('pin');

      const autoRedact = settingsRef.current?.autoRedact ?? true;
      const needsScan = autoRedact && !payload.scanned;
      if (!needsScan && !before) {
        setScan('idle');
        return;
      }

      setScan('running');
      let found: BlurAnnotation[] = [];
      let foundBefore: BlurAnnotation[] = [];
      let failed = false;
      if (needsScan) {
        try {
          [found, foundBefore] = await Promise.all([
            scanForSecrets(nextDoc),
            before ? scanForSecrets(before) : [],
          ]);
        } catch (err) {
          console.error('Secret check failed', err);
          failed = true;
        }
      }
      let combined: ImageDocument | null = null;
      if (before) {
        try {
          combined = await composeSideBySide(
            await burnRedactions(before, foundBefore),
            await burnRedactions(nextDoc, found),
            ['BEFORE', 'AFTER'],
          );
        } catch (err) {
          // Fall back to the new shot alone rather than leaving the check running
          console.error('Could not build the before/after image', err);
        }
      }
      if (sessionRef.current !== session) return;

      // An image that could not be checked is never written to history
      if (failed) session.canSave = false;
      if (combined) {
        setPreCompare({ doc: nextDoc, annotations: found });
        setHistory({ past: [], present: { doc: combined, annotations: [] }, future: [] });
      } else if (found.length > 0) {
        // Add them to every undo step too, so undo cannot uncover a secret
        const cover = (snapshot: CanvasSnapshot): CanvasSnapshot => ({
          ...snapshot,
          annotations: [...found, ...snapshot.annotations],
        });
        if (dragBeforeRef.current) dragBeforeRef.current = cover(dragBeforeRef.current);
        setHistory((h) => ({
          past: h.past.map(cover),
          present: cover(h.present),
          future: h.future.map(cover),
        }));
      }
      setScan(failed ? 'failed' : 'idle');
    },
    [flushHistorySave],
  );

  const closeDocument = useCallback(() => {
    sessionRef.current = null;
    pendingSaveRef.current = null;
    setScan('idle');
    setPreCompare(null);
    setHistory(INITIAL_HISTORY);
    setInstruction('');
    setSelectedId(null);
    setHoveredId(null);
  }, []);

  /** Sharing has to wait until the secret check has covered what it finds. */
  const isBlockedByScan = useCallback(() => {
    if (scan !== 'running') return false;
    flashStatus('Still checking for secrets. Try again in a moment.', 'err');
    return true;
  }, [scan, flashStatus]);

  // Listen to native events
  useEffect(() => {
    const offImg = window.pinsnap?.onImageLoaded((payload) => {
      setNeedsScreenPermission(false);
      void openDocument({
        ...payload,
        // Only a reopened entry carries its own goal; a new capture keeps the current one
        instruction: payload.instruction || undefined,
      });
    });
    const offError = window.pinsnap?.onCaptureError((error) => {
      if (error === 'screen-recording-permission') {
        setNeedsScreenPermission(true);
      } else if (error === 'no-capture-area') {
        flashStatus('Drag to capture an area first, then re-capture it', 'err');
      } else {
        flashStatus(`Capture failed: ${error}`, 'err');
      }
    });
    const offSettings = window.pinsnap?.onOpenSettings(() => {
      setSettingsOpen(true);
    });
    return () => {
      offImg?.();
      offError?.();
      offSettings?.();
    };
  }, [openDocument, flashStatus]);

  // History helpers (tracks both image crops and annotations so Cmd+Z reverts crops cleanly!)
  const commitAnnotations = useCallback((updater: (prev: Annotation[]) => Annotation[]) => {
    setHistory((h) => {
      const nextAnns = updater(h.present.annotations);
      return {
        past: [...h.past.slice(-29), h.present],
        present: { doc: h.present.doc, annotations: nextAnns },
        future: [],
      };
    });
  }, []);

  const commitSnapshot = useCallback((next: CanvasSnapshot) => {
    setHistory((h) => ({
      past: [...h.past.slice(-29), h.present],
      present: next,
      future: [],
    }));
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      return {
        past: h.past.slice(0, -1),
        present: previous,
        future: [h.present, ...h.future],
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      return {
        past: [...h.past, h.present],
        present: next,
        future: h.future.slice(1),
      };
    });
  }, []);

  // Load image from File/Blob (Paste or Drag & Drop)
  const loadFromFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const img = new Image();
        img.onload = () => {
          void openDocument({
            doc: {
              dataUrl,
              width: img.naturalWidth,
              height: img.naturalHeight,
              sourceLabel: file.name || 'Pasted Image',
            },
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [openDocument],
  );

  // Global Paste listener (works anywhere when not typing in an input, or when pasting an image)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            loadFromFile(file);
            flashStatus('Pasted screenshot from clipboard');
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadFromFile, flashStatus]);

  // Export actions
  const handleCopyImage = useCallback(async () => {
    if (!doc || isExporting || isBlockedByScan()) return;
    setIsExporting(true);
    try {
      const pngDataUrl = await renderAnnotatedPng(doc, annotations);
      await window.pinsnap?.copyImageDataUrl(pngDataUrl);
      flashStatus('Copied 2× annotated PNG to clipboard');
    } catch {
      flashStatus('Failed to copy image', 'err');
    } finally {
      setIsExporting(false);
    }
  }, [doc, annotations, isExporting, isBlockedByScan, flashStatus]);

  const handleCopyPromptAndSave = useCallback(async () => {
    if (!doc || isExporting || isBlockedByScan()) return;
    setIsExporting(true);
    try {
      const pngDataUrl = await renderAnnotatedPng(doc, annotations);
      const promptTemplate = buildStructuredPrompt({
        annotations,
        format: promptFormat,
        instruction,
        imagePath: IMAGE_PATH_PLACEHOLDER,
      });

      const res = await window.pinsnap?.saveAutoAndCopyPrompt({
        dataUrl: pngDataUrl,
        promptTemplate,
      });
      if (res?.ok) {
        flashStatus('Saved PNG & copied structured prompt to clipboard');
      } else {
        flashStatus(res?.error ?? 'Failed to save & copy', 'err');
      }
    } catch {
      flashStatus('Export failed', 'err');
    } finally {
      setIsExporting(false);
    }
  }, [doc, annotations, promptFormat, instruction, isExporting, isBlockedByScan, flashStatus]);

  const handleSaveDialog = useCallback(async () => {
    if (!doc || isExporting || isBlockedByScan()) return;
    setIsExporting(true);
    try {
      const pngDataUrl = await renderAnnotatedPng(doc, annotations);
      const res = await window.pinsnap?.savePngDialog(pngDataUrl);
      if (res?.ok) {
        flashStatus('Saved annotated PNG');
      } else if (!res?.canceled) {
        flashStatus(res?.error ?? 'Save failed', 'err');
      }
    } finally {
      setIsExporting(false);
    }
  }, [doc, annotations, isExporting, isBlockedByScan, flashStatus]);

  // Native text copies (selected text, inputs) get the same confirmation
  useEffect(() => {
    const onCopy = (e: ClipboardEvent) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | null;
      const fieldSelection =
        target && 'selectionStart' in target && target.selectionStart !== target.selectionEnd;
      if (fieldSelection || window.getSelection()?.toString()) flashStatus('Copied to clipboard');
    };
    document.addEventListener('copy', onCopy);
    return () => document.removeEventListener('copy', onCopy);
  }, [flashStatus]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key === 'Enter') {
        e.preventDefault();
        void handleCopyPromptAndSave();
        return;
      }

      if (mod && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        void handleCopyImage();
        return;
      }

      // Plain ⌘C / Ctrl+C copies the annotated image unless text is selected or being edited
      if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c') {
        const hasSelection = Boolean(window.getSelection()?.toString());
        if (!isTyping && !hasSelection && doc) {
          e.preventDefault();
          void handleCopyImage();
        }
        return;
      }

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveDialog();
        return;
      }

      if (mod && e.key === '0') {
        e.preventDefault();
        setZoom('fit');
        return;
      }

      if (mod && e.key.toLowerCase() === 'z' && !isTyping) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if (isTyping || settingsOpen) return;

      if (e.key === '1') setActiveTool('pin');
      else if (e.key === '2') setActiveTool('box');
      else if (e.key === '3') setActiveTool('arrow');
      else if (e.key === '4') setActiveTool('blur');
      else if (e.key === '5') setActiveTool('spotlight');
      else if (e.key === '6') setActiveTool('crop');
      else if (e.key.toLowerCase() === 't') setActiveTool('text');
      else if (e.key.toLowerCase() === 'i') setActiveTool('eyedropper');
      else if ((e.key === 'Backspace' || e.key === 'Delete') && selectedId) {
        e.preventDefault();
        commitAnnotations((prev) => deleteAnnotation(prev, selectedId));
        setSelectedId(null);
        setHoveredId((prev) => (prev === selectedId ? null : prev));
        setFocusRequestId((prev) => (prev === selectedId ? null : prev));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCopyPromptAndSave,
    handleCopyImage,
    handleSaveDialog,
    handleUndo,
    doc,
    handleRedo,
    selectedId,
    settingsOpen,
    commitAnnotations,
  ]);

  const handleCapture = async () => {
    const res = await window.pinsnap?.captureScreen();
    if (res && !res.ok && !res.canceled && res.error) {
      flashStatus(res.error, 'err');
    }
  };

  const handleToggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    void window.pinsnap?.updateSettings({ theme: nextDark ? 'dark' : 'light' }).then(setSettings);
  };

  const handleAddPin = (x: number, y: number) => {
    const createdId = createAnnotationId('pin');
    commitAnnotations((prev) => addPin(prev, { id: createdId, x, y, color: activeColor }).annotations);
    setSelectedId(createdId);
    setFocusRequestId(createdId);
  };

  const handleMovePin = (id: string, x: number, y: number, commit: boolean) => {
    if (!commit) {
      if (!dragBeforeRef.current) {
        dragBeforeRef.current = history.present;
      }
      setHistory((h) => ({
        ...h,
        present: {
          doc: h.present.doc,
          annotations: movePointAnnotation(h.present.annotations, id, x, y),
        },
      }));
    } else {
      const before = dragBeforeRef.current;
      dragBeforeRef.current = null;
      if (before) {
        setHistory((h) => ({
          past: [...h.past.slice(-29), before],
          present: {
            doc: h.present.doc,
            annotations: movePointAnnotation(h.present.annotations, id, x, y),
          },
          future: [],
        }));
      }
    }
  };

  const handleChangeShape = (id: string, shape: CropRect | ArrowLine | null) => {
    if (!shape) {
      const before = dragBeforeRef.current;
      dragBeforeRef.current = null;
      if (before) {
        setHistory((h) => ({ ...h, past: [...h.past.slice(-29), before], future: [] }));
      }
      return;
    }
    if (!dragBeforeRef.current) dragBeforeRef.current = history.present;
    setHistory((h) => ({
      ...h,
      present: {
        doc: h.present.doc,
        annotations: h.present.annotations.map((a) => (a.id === id ? { ...a, ...shape } : a)),
      },
    }));
  };

  const handleAddBox = (rect: { x: number; y: number; width: number; height: number }) => {
    const createdId = createAnnotationId('box');
    commitAnnotations((prev) =>
      addBox(prev, { id: createdId, ...rect, color: activeColor, ...boxStyle, withPin: true })
        .annotations,
    );
    setSelectedId(createdId);
    setFocusRequestId(createdId);
  };

  const handleAddArrow = (line: { x1: number; y1: number; x2: number; y2: number }) => {
    const createdId = createAnnotationId('arrow');
    commitAnnotations(
      (prev) =>
        addArrow(prev, { id: createdId, ...line, color: activeColor, ...arrowStyle }).annotations,
    );
    setSelectedId(createdId);
  };

  const handleAddBlur = (rect: { x: number; y: number; width: number; height: number }) => {
    const createdId = createAnnotationId('blur');
    commitAnnotations((prev) =>
      addBlur(prev, { id: createdId, ...rect, ...redactStyle }).annotations,
    );
    setSelectedId(createdId);
  };

  const handleAddSpotlight = (rect: { x: number; y: number; width: number; height: number }) => {
    const createdId = createAnnotationId('spot');
    commitAnnotations((prev) =>
      addSpotlight(prev, { id: createdId, ...rect, ...spotlightStyle }).annotations,
    );
    setSelectedId(createdId);
  };

  const handleStyleAnnotation = (id: string, patch: Record<string, unknown>) => {
    const target = annotations.find((a) => a.id === id);
    if (!target) return;
    if (
      (target.kind === 'box' || target.kind === 'arrow' || target.kind === 'pin') &&
      typeof patch.color === 'string'
    ) {
      setActiveColor(patch.color as AccentColor);
    }
    if (target.kind === 'box') {
      setBoxStyle((prev) => ({
        stroke: (patch.stroke as StrokeSize | undefined) ?? prev.stroke,
        fill: (patch.fill as BoxFill | undefined) ?? prev.fill,
      }));
    } else if (target.kind === 'arrow') {
      setArrowStyle((prev) => ({
        stroke: (patch.stroke as StrokeSize | undefined) ?? prev.stroke,
        dashed: (patch.dashed as boolean | undefined) ?? prev.dashed,
      }));
    } else if (target.kind === 'blur') {
      setRedactStyle((prev) => ({
        style: (patch.style as RedactStyle | undefined) ?? prev.style,
        color: (patch.color as RedactColor | undefined) ?? prev.color,
      }));
    } else if (target.kind === 'spotlight') {
      setSpotlightStyle((prev) => ({
        dim: (patch.dim as SpotlightDim | undefined) ?? prev.dim,
        border: (patch.border as boolean | undefined) ?? prev.border,
      }));
    }
    commitAnnotations((prev) =>
      prev.map((a) => (a.id === id ? ({ ...a, ...patch } as Annotation) : a)),
    );
  };

  const handleAddText = (x: number, y: number): string => {
    const createdId = createAnnotationId('txt');
    commitAnnotations((prev) =>
      addTextLabel(prev, { id: createdId, x, y, color: activeColor, ...textStyle }).annotations,
    );
    setSelectedId(createdId);
    return createdId;
  };

  const handleUpdateText = (id: string, text: string) => {
    setHistory((h) => ({
      ...h,
      present: {
        doc: h.present.doc,
        annotations: updateTextLabel(h.present.annotations, id, text),
      },
    }));
  };

  const handleStyleText = (id: string, patch: Partial<TextStyle>) => {
    const { color, ...rest } = patch;
    if (color) setActiveColor(color);
    setTextStyle((prev) => ({ ...prev, ...rest }));
    setHistory((h) => {
      const label = h.present.annotations.find((a) => a.id === id);
      if (label?.kind !== 'text') return h;
      const present = {
        ...h.present,
        annotations: h.present.annotations.map((a) => (a === label ? { ...label, ...patch } : a)),
      };
      // Styling a label before typing belongs to the same undo step as adding it
      if (!label.text.trim()) return { ...h, present };
      return { past: [...h.past.slice(-29), h.present], present, future: [] };
    });
  };

  const handleDropEmptyText = (id: string) => {
    setSelectedId(null);
    setHistory((h) => {
      if (!h.present.annotations.some((a) => a.id === id)) return h;
      // Never typed into: take back the undo step that added it
      const previous = h.past[h.past.length - 1];
      if (previous && !previous.annotations.some((a) => a.id === id)) {
        return { ...h, past: h.past.slice(0, -1), present: previous };
      }
      return {
        past: [...h.past.slice(-29), h.present],
        present: { ...h.present, annotations: deleteAnnotation(h.present.annotations, id) },
        future: [],
      };
    });
  };

  const handlePickColorHex = (hex: string) => {
    void window.pinsnap?.copyText(hex);
    flashStatus(`Copied ${hex} to clipboard`);
  };

  const handleToggleFloat = async () => {
    const next = !isFloating;
    const applied = await window.pinsnap?.setAlwaysOnTop(next);
    setIsFloating(Boolean(applied));
    flashStatus(applied ? 'Pinned PinSnap on top of other windows' : 'Unpinned window');
  };

  const handleApplyCrop = async (rect: CropRect) => {
    if (!doc || isBlockedByScan()) return;
    try {
      const croppedDoc = await cropImageDocument(doc, rect);
      commitSnapshot({
        doc: croppedDoc,
        annotations: remapAnnotationsForCrop(annotations, rect),
      });
      setActiveTool('pin');
      setZoom('fit');
      flashStatus(`Cropped to ${croppedDoc.width} × ${croppedDoc.height} px (⌘Z to undo)`);
    } catch {
      flashStatus('Failed to crop image', 'err');
    }
  };

  const handleCompareReferenceFile = (file: File) => {
    if (!doc || !file.type.startsWith('image/') || isBlockedByScan()) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = async () => {
        const refDoc: ImageDocument = {
          dataUrl,
          width: img.naturalWidth,
          height: img.naturalHeight,
          sourceLabel: file.name,
        };
        const current = preCompare ?? history.present;
        try {
          const found =
            settings?.autoRedact === false ? [] : await scanForSecrets(refDoc);
          // Flatten redactions first: the combined image starts without annotations
          const combined = await composeSideBySide(
            await burnRedactions(refDoc, found),
            await burnRedactions(current.doc ?? doc, current.annotations),
          );
          setPreCompare(current);
          commitSnapshot({ doc: combined, annotations: [] });
        } catch {
          flashStatus('Could not check the reference image for secrets', 'err');
          return;
        }
        setZoom('fit');
        flashStatus('Side-by-side compare ready — drop pins on either side');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleToggleCompare = () => {
    if (preCompare) {
      commitSnapshot(preCompare);
      setPreCompare(null);
      setZoom('fit');
      flashStatus('Exited side-by-side compare');
    } else {
      compareFileInputRef.current?.click();
    }
  };

  const handleRunOcr = async () => {
    if (!doc || isRunningOcr || isBlockedByScan()) return;
    setIsRunningOcr(true);
    try {
      const res = await window.pinsnap?.extractTextOcr(
        (await burnRedactions(doc, annotations)).dataUrl,
      );
      if (res?.ok && res.text) {
        const lineCount = res.text.split(/\r?\n/).filter(Boolean).length;
        setOcrCopied(true);
        setTimeout(() => setOcrCopied(false), 2200);
        flashStatus(`Copied ${lineCount} ${lineCount === 1 ? 'line' : 'lines'} as Markdown`);
      } else if (res?.ok) {
        flashStatus('No readable text detected in this screenshot', 'err');
      } else {
        flashStatus(res?.error ?? 'OCR failed', 'err');
      }
    } finally {
      setIsRunningOcr(false);
    }
  };

  const handleOpenHistory = async (id: string) => {
    try {
      await openDocument(await window.pinsnap!.historyOpen(id));
    } catch {
      flashStatus('Could not open that capture', 'err');
      refreshHistoryItems();
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await window.pinsnap?.historyDelete(id);
      flashStatus('Deleted capture');
    } catch {
      flashStatus('Could not delete that capture', 'err');
    }
    refreshHistoryItems();
  };

  const handleDiscardCapture = () => {
    const sourcePath = doc?.sourcePath;
    if (sourcePath) void window.pinsnap?.deleteSavedFile(sourcePath);

    const session = sessionRef.current;
    if (session) {
      session.discarded = true;
      // Runs after any save in progress, which may be what creates the entry
      saveQueueRef.current = saveQueueRef.current
        .then(async () => {
          if (session.historyId) await window.pinsnap?.historyDelete(session.historyId);
        })
        .catch((err) => console.error('Could not delete capture from history', err));
    }
    closeDocument();
    flashStatus('Discarded screenshot');
  };

  const handleUpdateNote = (id: string, note: string) => {
    setHistory((h) => ({
      ...h,
      present: {
        doc: h.present.doc,
        annotations: updateAnnotationNote(h.present.annotations, id, note),
      },
    }));
  };

  const handleSelectTool = useCallback((tool: ToolType) => {
    const el = document.activeElement as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) {
      el.blur();
    }
    setActiveTool(tool);
  }, []);

  const handleDeleteAnnotation = (id: string) => {
    commitAnnotations((prev) => deleteAnnotation(prev, id));
    if (selectedId === id) setSelectedId(null);
    if (hoveredId === id) setHoveredId(null);
    if (focusRequestId === id) setFocusRequestId(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadFromFile(file);
  };

  const handlePasteButton = async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          loadFromFile(new File([blob], 'Clipboard.png', { type: imgType }));
          return;
        }
      }
      flashStatus('No image found in clipboard — press ⌘V / Ctrl+V after copying one', 'err');
    } catch {
      flashStatus('Press ⌘V / Ctrl+V to paste directly from clipboard');
    }
  };

  const autoRedactionCount = annotations.filter(isAutoRedaction).length;

  const isMac = window.pinsnap?.platform === 'darwin';
  const hotkeyLabel = (settings?.hotkey ?? 'Alt+Shift+2')
    .replace('CommandOrControl', isMac ? '⌘' : 'Ctrl')
    .replace('Alt', isMac ? '⌥' : 'Alt')
    .replace('Shift', isMac ? '⇧' : 'Shift')
    .replace(/\+/g, isMac ? '' : '+');

  return (
    <div
      className="h-screen w-screen flex flex-col app-surface overflow-hidden relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadFromFile(f);
          e.target.value = '';
        }}
      />

      <input
        ref={compareFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleCompareReferenceFile(f);
          e.target.value = '';
        }}
      />

      <Toolbar
        hasImage={Boolean(doc)}
        sourceLabel={doc?.sourceLabel}
        hasAnnotations={annotations.some((a) => !isAutoRedaction(a))}
        isComparing={Boolean(preCompare)}
        isRunningOcr={isRunningOcr}
        ocrCopied={ocrCopied}
        isFloating={isFloating}
        onGoHome={() => {
          flushHistorySave();
          closeDocument();
        }}
        onDiscardCapture={handleDiscardCapture}
        onClearAnnotations={() => {
          // Detected secrets stay covered; they have their own button
          commitAnnotations((prev) => prev.filter(isAutoRedaction));
          setSelectedId(null);
          setHoveredId(null);
        }}
        onToggleCompare={handleToggleCompare}
        onRunOcr={() => void handleRunOcr()}
        onToggleFloat={() => void handleToggleFloat()}
        zoom={zoom}
        onZoomIn={() => setZoom((z) => Math.min(2.5, (z === 'fit' ? 1 : z) + 0.25))}
        onZoomOut={() => setZoom((z) => Math.max(0.25, (z === 'fit' ? 1 : z) - 0.25))}
        onZoomFit={() => setZoom('fit')}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onCapture={() => void handleCapture()}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 min-h-0 flex overflow-hidden">
        {doc ? (
          <>
            <AnnotationCanvas
              doc={doc}
              annotations={annotations}
              activeTool={activeTool}
              onSelectTool={handleSelectTool}
              activeColor={activeColor}
              onSelectColor={setActiveColor}
              canUndo={history.past.length > 0}
              canRedo={history.future.length > 0}
              onUndo={handleUndo}
              onRedo={handleRedo}
              zoom={zoom}
              hoveredId={hoveredId}
              selectedId={selectedId}
              onHoverChange={setHoveredId}
              onSelectChange={setSelectedId}
              onAddPin={handleAddPin}
              onMovePin={handleMovePin}
              onAddBox={handleAddBox}
              onAddArrow={handleAddArrow}
              onAddBlur={handleAddBlur}
              onAddSpotlight={handleAddSpotlight}
              onChangeShape={handleChangeShape}
              onAddText={handleAddText}
              onUpdateText={handleUpdateText}
              onStyleText={handleStyleText}
              onStyleAnnotation={handleStyleAnnotation}
              onDropEmptyText={handleDropEmptyText}
              onPickColorHex={handlePickColorHex}
              onApplyCrop={(rect) => void handleApplyCrop(rect)}
              onDeleteAnnotation={handleDeleteAnnotation}
            />

            <PromptSidebar
              annotations={annotations}
              instruction={instruction}
              onInstructionChange={setInstruction}
              format={promptFormat}
              onFormatChange={setPromptFormat}
              hoveredId={hoveredId}
              selectedId={selectedId}
              focusRequestId={focusRequestId}
              onHoverChange={setHoveredId}
              onSelectChange={setSelectedId}
              onUpdateNote={handleUpdateNote}
              onDeleteAnnotation={handleDeleteAnnotation}
              hasImage={Boolean(doc)}
              isExporting={isExporting}
              onCopyImage={() => void handleCopyImage()}
              onCopyPromptAndSave={() => void handleCopyPromptAndSave()}
              onSaveDialog={() => void handleSaveDialog()}
              onCopyPromptOnly={(text) => {
                void window.pinsnap?.copyText(text).then((res) => {
                  if (res?.ok) flashStatus('Copied prompt to clipboard');
                  else flashStatus('Failed to copy prompt', 'err');
                });
              }}
            />
          </>
        ) : (
          <EmptyState
            hotkeyLabel={hotkeyLabel}
            historyItems={historyItems}
            keepHistory={keepHistory}
            onCapture={() => void handleCapture()}
            onPaste={() => void handlePasteButton()}
            onOpenFilePicker={() => fileInputRef.current?.click()}
            onLoadSample={() => {
              void openDocument({ doc: createSampleUiScreenshot(), save: false });
              flashStatus('Sample loaded — click anywhere to drop Pin #1');
            }}
            onOpenHistory={(id) => void handleOpenHistory(id)}
            onDeleteHistory={(id) => void handleDeleteHistory(id)}
          />
        )}
      </main>

      {/* Drag & drop overlay */}
      {isDragOver && (
        <div className="fixed inset-0 z-40 bg-[#F43F5E]/12 border-2 border-dashed border-[#F43F5E] backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
          <div className="px-5 py-2.5 rounded-xl bg-[#111318]/90 text-white text-[14px] font-semibold shadow-xl">
            Drop screenshot to annotate in PinSnap
          </div>
        </div>
      )}

      {/* Secret check result */}
      {doc && (scan !== 'idle' || autoRedactionCount > 0) && (
        <div
          role="status"
          className="fixed top-14 left-3.5 z-30 flex items-center gap-2 h-8 pl-3 pr-1.5 rounded-full text-[12px] font-medium border shadow-md"
          style={{
            backgroundColor: 'var(--surface-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {scan === 'running' ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span className="pr-2">Checking for secrets…</span>
            </>
          ) : scan === 'failed' ? (
            <>
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
              <span className="pr-2">Not checked for secrets</span>
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5 text-[#F43F5E]" />
              <span>
                {autoRedactionCount} possible {autoRedactionCount === 1 ? 'secret' : 'secrets'}{' '}
                hidden
              </span>
              <button
                type="button"
                onClick={() => commitAnnotations((prev) => prev.filter((a) => !isAutoRedaction(a)))}
                title="Uncover all of them. To uncover one, select it and press Delete."
                className="h-6 px-2.5 rounded-full cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                style={{ color: 'var(--text-secondary)' }}
              >
                Show all
              </button>
            </>
          )}
        </div>
      )}

      {/* Subtle floating status confirmation pill (top-center so it never collides with the bottom Tool Dock) */}
      {statusBanner && (
        <div
          key={statusBanner.id}
          role="status"
          aria-live="polite"
          className={`status-toast fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-medium shadow-lg border ${
            statusBanner.tone === 'err'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-[#14171F]/95 text-white border-white/15 backdrop-blur-md'
          }`}
        >
          {statusBanner.tone !== 'err' && /copied/i.test(statusBanner.text) && (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden />
          )}
          {statusBanner.text}
        </div>
      )}

      {needsScreenPermission && (
        <div
          role="alert"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 w-max max-w-[calc(100vw-2rem)] pl-4 pr-2.5 py-2.5 rounded-xl text-[12px] shadow-lg border bg-[#14171F] text-white border-white/15"
        >
          <div>
            <p className="font-semibold">macOS is blocking screen capture</p>
            <p className="text-white/70">
              Turn on PinSnap under Screen Recording, then choose Quit &amp; Reopen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void window.pinsnap?.openScreenRecordingSettings()}
            className="shrink-0 px-3 py-1.5 rounded-lg font-medium bg-rose-600 hover:bg-rose-500"
          >
            Open System Settings
          </button>
          <button
            type="button"
            onClick={() => setNeedsScreenPermission(false)}
            className="shrink-0 px-2 py-1.5 rounded-lg text-white/70 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {settingsOpen && settings && (
        <SettingsModal
          settings={settings}
          onSave={async (patch) => {
            const updated = await window.pinsnap?.updateSettings(patch);
            if (updated) {
              setSettings(updated);
              setPromptFormat(updated.defaultPromptFormat);
              flashStatus('Settings saved');
            }
          }}
          onHistoryCleared={refreshHistoryItems}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
