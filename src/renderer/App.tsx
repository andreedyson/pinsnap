import React, { useCallback, useEffect, useRef, useState } from 'react';
import { remapAnnotationsForCrop, type CropRect } from '@shared/crop';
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
  ImageDocument,
  PromptFormat,
  RecentCapture,
  ToolType,
} from '@shared/types';
import { AnnotationCanvas } from './components/AnnotationCanvas';
import { EmptyState } from './components/EmptyState';
import { PromptSidebar } from './components/PromptSidebar';
import { SettingsModal } from './components/SettingsModal';
import { Toolbar } from './components/Toolbar';
import { renderAnnotatedPng } from './lib/exportCanvas';
import { composeSideBySide, cropImageDocument } from './lib/imageTransforms';
import { createSampleUiScreenshot } from './lib/sampleScreenshot';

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

export function App() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const [preCompareDoc, setPreCompareDoc] = useState<ImageDocument | null>(null);
  const [recentCaptures, setRecentCaptures] = useState<RecentCapture[]>([]);
  const [isRunningOcr, setIsRunningOcr] = useState(false);
  const [ocrCopied, setOcrCopied] = useState(false);
  const [isFloating, setIsFloating] = useState(false);
  const [history, setHistory] = useState<HistoryState>(INITIAL_HISTORY);
  const doc = history.present.doc;
  const annotations = history.present.annotations;
  const [activeTool, setActiveTool] = useState<ToolType>('pin');
  const [activeColor, setActiveColor] = useState<AccentColor>('#F43F5E');
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [instruction, setInstruction] = useState('');
  const [promptFormat, setPromptFormat] = useState<PromptFormat>('agent');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusRequestId, setFocusRequestId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ text: string; tone?: 'ok' | 'err' } | null>(
    null,
  );

  const [needsScreenPermission, setNeedsScreenPermission] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const compareFileInputRef = useRef<HTMLInputElement>(null);
  const dragBeforeRef = useRef<CanvasSnapshot | null>(null);

  const refreshRecentCaptures = useCallback(() => {
    void window.pinsnap?.getRecentCaptures(5).then((items) => {
      if (items) setRecentCaptures(items);
    });
  }, []);

  useEffect(() => {
    if (!doc) {
      refreshRecentCaptures();
    }
  }, [doc, refreshRecentCaptures]);

  const flashStatus = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setStatusBanner({ text, tone });
    setTimeout(() => {
      setStatusBanner((curr) => (curr?.text === text ? null : curr));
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

  const loadNewDocument = useCallback((nextDoc: ImageDocument) => {
    setPreCompareDoc(null);
    setHistory({
      past: [],
      present: { doc: nextDoc, annotations: [] },
      future: [],
    });
    setSelectedId(null);
    setHoveredId(null);
    setZoom('fit');
    setActiveTool('pin');
  }, []);

  // Listen to Electron main events
  useEffect(() => {
    const offImg = window.pinsnap?.onImageLoaded((loadedDoc) => {
      setNeedsScreenPermission(false);
      loadNewDocument(loadedDoc);
    });
    const offError = window.pinsnap?.onCaptureError((error) => {
      if (error === 'screen-recording-permission') {
        setNeedsScreenPermission(true);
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
  }, [loadNewDocument, flashStatus]);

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
          loadNewDocument({
            dataUrl,
            width: img.naturalWidth,
            height: img.naturalHeight,
            sourceLabel: file.name || 'Pasted Image',
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [loadNewDocument],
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
    if (!doc || isExporting) return;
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
  }, [doc, annotations, isExporting, flashStatus]);

  const handleCopyPromptAndSave = useCallback(async () => {
    if (!doc || isExporting) return;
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
  }, [doc, annotations, promptFormat, instruction, isExporting, flashStatus]);

  const handleSaveDialog = useCallback(async () => {
    if (!doc || isExporting) return;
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
  }, [doc, annotations, isExporting, flashStatus]);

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

      if (isTyping) return;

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
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCopyPromptAndSave,
    handleCopyImage,
    handleSaveDialog,
    handleUndo,
    handleRedo,
    selectedId,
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

  const handleChangeRect = (id: string, rect: CropRect | null) => {
    if (!rect) {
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
        annotations: h.present.annotations.map((a) =>
          a.id === id && (a.kind === 'spotlight' || a.kind === 'blur') ? { ...a, ...rect } : a,
        ),
      },
    }));
  };

  const handleAddBox = (rect: { x: number; y: number; width: number; height: number }) => {
    const createdId = createAnnotationId('box');
    commitAnnotations((prev) =>
      addBox(prev, { id: createdId, ...rect, color: activeColor, withPin: true }).annotations,
    );
    setSelectedId(createdId);
    setFocusRequestId(createdId);
  };

  const handleAddArrow = (line: { x1: number; y1: number; x2: number; y2: number }) => {
    commitAnnotations((prev) => addArrow(prev, { ...line, color: activeColor }).annotations);
  };

  const handleAddBlur = (rect: { x: number; y: number; width: number; height: number }) => {
    const createdId = createAnnotationId('blur');
    commitAnnotations((prev) => addBlur(prev, { id: createdId, ...rect }).annotations);
    setSelectedId(createdId);
  };

  const handleAddSpotlight = (rect: { x: number; y: number; width: number; height: number }) => {
    const createdId = createAnnotationId('spot');
    commitAnnotations((prev) => addSpotlight(prev, { id: createdId, ...rect }).annotations);
    setSelectedId(createdId);
  };

  const handleAddText = (x: number, y: number): string => {
    const createdId = createAnnotationId('txt');
    commitAnnotations((prev) =>
      addTextLabel(prev, { id: createdId, x, y, color: activeColor }).annotations,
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
    if (!doc) return;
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
    if (!doc || !file.type.startsWith('image/')) return;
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
        const current = preCompareDoc ?? doc;
        setPreCompareDoc(current);
        const combined = await composeSideBySide(refDoc, current);
        commitSnapshot({ doc: combined, annotations: [] });
        setZoom('fit');
        flashStatus('Side-by-side compare ready — drop pins on either side');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleToggleCompare = () => {
    if (preCompareDoc) {
      const restored = preCompareDoc;
      setPreCompareDoc(null);
      commitSnapshot({ doc: restored, annotations: [] });
      setZoom('fit');
      flashStatus('Exited side-by-side compare');
    } else {
      compareFileInputRef.current?.click();
    }
  };

  const handleRunOcr = async () => {
    if (!doc || isRunningOcr) return;
    setIsRunningOcr(true);
    try {
      const res = await window.pinsnap?.extractTextOcr(doc.dataUrl);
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

  const handleOpenRecent = async (filePath: string) => {
    const loaded = await window.pinsnap?.readImageFile(filePath);
    if (loaded) {
      loadNewDocument(loaded);
    } else {
      flashStatus('Could not open that screenshot', 'err');
      refreshRecentCaptures();
    }
  };

  const handleDeleteRecent = async (filePath: string) => {
    const res = await window.pinsnap?.deleteSavedFile(filePath);
    if (res?.ok) {
      flashStatus('Deleted screenshot');
      refreshRecentCaptures();
    }
  };

  const handleDiscardCapture = async () => {
    const sourcePath = doc?.sourcePath;
    if (sourcePath) {
      await window.pinsnap?.deleteSavedFile(sourcePath);
    }
    setPreCompareDoc(null);
    setHistory(INITIAL_HISTORY);
    setInstruction('');
    setSelectedId(null);
    setHoveredId(null);
    flashStatus(sourcePath ? 'Deleted screenshot' : 'Discarded screenshot');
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

  const handleDeleteAnnotation = (id: string) => {
    commitAnnotations((prev) => deleteAnnotation(prev, id));
    if (selectedId === id) setSelectedId(null);
    if (hoveredId === id) setHoveredId(null);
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
        hasAnnotations={annotations.length > 0}
        isComparing={Boolean(preCompareDoc)}
        isRunningOcr={isRunningOcr}
        ocrCopied={ocrCopied}
        isFloating={isFloating}
        onGoHome={() => {
          setPreCompareDoc(null);
          setHistory(INITIAL_HISTORY);
          setInstruction('');
          setSelectedId(null);
          setHoveredId(null);
        }}
        onDiscardCapture={() => void handleDiscardCapture()}
        onClearAnnotations={() => {
          commitAnnotations(() => []);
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
              onSelectTool={setActiveTool}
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
              onChangeRect={handleChangeRect}
              onAddText={handleAddText}
              onUpdateText={handleUpdateText}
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
                void window.pinsnap?.copyText(text);
              }}
            />
          </>
        ) : (
          <EmptyState
            hotkeyLabel={hotkeyLabel}
            recentCaptures={recentCaptures}
            onCapture={() => void handleCapture()}
            onPaste={() => void handlePasteButton()}
            onOpenFilePicker={() => fileInputRef.current?.click()}
            onLoadSample={() => {
              loadNewDocument(createSampleUiScreenshot());
              flashStatus('Sample loaded — click anywhere to drop Pin #1');
            }}
            onOpenRecent={(fp) => void handleOpenRecent(fp)}
            onDeleteRecent={(fp) => void handleDeleteRecent(fp)}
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

      {/* Subtle floating status confirmation pill (top-center so it never collides with the bottom Tool Dock) */}
      {statusBanner && (
        <div
          className={`fixed top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full text-[12px] font-medium shadow-lg border transition-all ${
            statusBanner.tone === 'err'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-[#14171F]/95 text-white border-white/15 backdrop-blur-md'
          }`}
        >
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
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
