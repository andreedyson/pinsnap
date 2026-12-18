import React, { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { CropRect } from '@shared/crop';
import { clamp01 } from '@shared/pins';
import { getExportScale, getTextFontSize, getTextPaint, TEXT_LAYOUT } from '@shared/textStyle';
import {
  dragArrow,
  dragRect,
  hitTestShape,
  type ArrowDragMode,
  type ArrowLine,
  type RectDragMode,
  type ResizeHandle,
} from '@shared/rects';
import {
  SPOTLIGHT_DIM_ALPHA,
  type AccentColor,
  type Annotation,
  type ImageDocument,
  type StrokeSize,
  type TextStyle,
  type ToolType,
} from '@shared/types';
import { REDACTION_COLOR } from '../lib/imageTransforms';
import { AnnotationStyleBar } from './AnnotationStyleBar';
import { TextStyleBar } from './TextStyleBar';
import { ToolDock } from './ToolDock';

const BOX_STROKE_PX: Record<StrokeSize, number> = { s: 1.8, m: 2.6, l: 4 };
const ARROW_STROKE_PX: Record<StrokeSize, number> = { s: 2.2, m: 3.2, l: 4.8 };

function PixelRedactPreview({
  source,
  x,
  y,
  width,
  height,
}: {
  source: HTMLCanvasElement | null;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const out = canvasRef.current;
    if (!out || !source) return;
    const sx = Math.floor(x * source.width);
    const sy = Math.floor(y * source.height);
    const sw = Math.max(1, Math.ceil((x + width) * source.width) - sx);
    const sh = Math.max(1, Math.ceil((y + height) * source.height) - sy);
    const block = Math.max(8, Math.round(Math.min(source.width, source.height) * 0.014));
    const smallW = Math.max(2, Math.round(sw / block));
    const smallH = Math.max(2, Math.round(sh / block));
    out.width = smallW;
    out.height = smallH;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, smallW, smallH);
  }, [source, x, y, width, height]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block pointer-events-none"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

interface AnnotationCanvasProps {
  doc: ImageDocument;
  annotations: Annotation[];
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  activeColor: AccentColor;
  onSelectColor: (color: AccentColor) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number | 'fit';
  hoveredId: string | null;
  selectedId: string | null;
  onHoverChange: (id: string | null) => void;
  onSelectChange: (id: string | null) => void;
  onAddPin: (x: number, y: number) => void;
  onMovePin: (id: string, x: number, y: number, commit: boolean) => void;
  onAddBox: (rect: { x: number; y: number; width: number; height: number }) => void;
  onAddArrow: (line: { x1: number; y1: number; x2: number; y2: number }) => void;
  onAddBlur: (rect: { x: number; y: number; width: number; height: number }) => void;
  onAddSpotlight: (rect: { x: number; y: number; width: number; height: number }) => void;
  /** shape is null on release, which commits the drag as one undo step */
  onChangeShape: (id: string, shape: CropRect | ArrowLine | null) => void;
  onAddText: (x: number, y: number) => string;
  onUpdateText: (id: string, text: string) => void;
  onStyleText: (id: string, patch: Partial<TextStyle>) => void;
  onStyleAnnotation: (id: string, patch: Record<string, unknown>) => void;
  /** Removes a label that was left empty */
  onDropEmptyText: (id: string) => void;
  onPickColorHex: (hex: string) => void;
  onApplyCrop: (rect: CropRect) => void;
  onDeleteAnnotation: (id: string) => void;
}

interface DraftShape {
  tool: 'box' | 'arrow' | 'blur' | 'spotlight' | 'crop';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface ShapeDrag {
  id: string;
  startX: number;
  startY: number;
  cursor: string;
  /** Where the shape ends up for a pointer delta */
  apply: (dx: number, dy: number) => CropRect | ArrowLine;
  /** A plain click here should drop a pin */
  pinOnClick: boolean;
}

/** Pointer travel, in pixels, before a press counts as a drag */
const DRAG_THRESHOLD = 3;

function blurActiveInput() {
  const el = document.activeElement as HTMLElement | null;
  if (
    el &&
    (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
  ) {
    el.blur();
  }
}

const RESIZE_CURSOR: Record<ResizeHandle, string> = {
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
};

const EDGE_HANDLES: [ResizeHandle, string][] = [
  ['n', 'inset-x-0 -top-1.5 h-3'],
  ['s', 'inset-x-0 -bottom-1.5 h-3'],
  ['w', 'inset-y-0 -left-1.5 w-3'],
  ['e', 'inset-y-0 -right-1.5 w-3'],
];

const CORNER_HANDLES: [ResizeHandle, string][] = [
  ['nw', '-left-2.5 -top-2.5'],
  ['ne', '-right-2.5 -top-2.5'],
  ['sw', '-left-2.5 -bottom-2.5'],
  ['se', '-right-2.5 -bottom-2.5'],
];

/** Edges are always grabbable; corner dots appear once the shape is selected. */
function ResizeHandles({
  showCorners,
  onStart,
}: {
  showCorners: boolean;
  onStart: (e: React.PointerEvent, handle: ResizeHandle) => void;
}) {
  const stopDelete = (e: React.MouseEvent) => e.stopPropagation();
  return (
    <>
      {EDGE_HANDLES.map(([handle, position]) => (
        <div
          key={handle}
          onPointerDown={(e) => onStart(e, handle)}
          onDoubleClick={stopDelete}
          className={`absolute pointer-events-auto ${position}`}
          style={{ cursor: RESIZE_CURSOR[handle] }}
        />
      ))}
      {showCorners && CORNER_HANDLES.map(([handle, position]) => (
        <div
          key={handle}
          onPointerDown={(e) => onStart(e, handle)}
          onDoubleClick={stopDelete}
          className={`absolute pointer-events-auto w-5 h-5 flex items-center justify-center ${position}`}
          style={{ cursor: RESIZE_CURSOR[handle] }}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-white border-2 border-[#F43F5E] shadow-md" />
        </div>
      ))}
    </>
  );
}

export function AnnotationCanvas({
  doc,
  annotations,
  activeTool,
  onSelectTool,
  activeColor,
  onSelectColor,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  hoveredId,
  selectedId,
  onHoverChange,
  onSelectChange,
  onAddPin,
  onMovePin,
  onAddBox,
  onAddArrow,
  onAddBlur,
  onAddSpotlight,
  onChangeShape,
  onAddText,
  onUpdateText,
  onStyleText,
  onStyleAnnotation,
  onDropEmptyText,
  onPickColorHex,
  onApplyCrop,
  onDeleteAnnotation,
}: AnnotationCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const samplerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [draft, setDraft] = useState<DraftShape | null>(null);
  const [pendingCrop, setPendingCrop] = useState<CropRect | null>(null);
  const [draggingPinId, setDraggingPinId] = useState<string | null>(null);
  const [shapeDrag, setShapeDrag] = useState<ShapeDrag | null>(null);
  const dragMovedRef = useRef(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  /** Keeps a label under the cursor where it was grabbed, instead of centring it */
  const grabOffsetRef = useRef({ x: 0, y: 0 });
  const pressRef = useRef({ x: 0, y: 0 });
  const openedTextRef = useRef(false);
  const [hoverColor, setHoverColor] = useState<{ hex: string; x: number; y: number } | null>(null);

  const [samplerReady, setSamplerReady] = useState(0);

  // Cache an offscreen 1:1 canvas whenever doc changes for 0ms Eyedropper & Pixel Redact sampling
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || doc.width;
      c.height = img.naturalHeight || doc.height;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        samplerCanvasRef.current = c;
        setSamplerReady((n) => n + 1);
      }
    };
    img.src = doc.dataUrl;
  }, [doc.dataUrl, doc.width, doc.height]);

  useEffect(() => {
    if (activeTool !== 'eyedropper') {
      setHoverColor(null);
    }
  }, [activeTool]);

  const sampleHexAt = (nx: number, ny: number): string | null => {
    const c = samplerCanvasRef.current;
    if (!c) return null;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    const px = Math.min(c.width - 1, Math.max(0, Math.floor(nx * c.width)));
    const py = Math.min(c.height - 1, Math.max(0, Math.floor(ny * c.height)));
    const [r, g, b] = ctx.getImageData(px, py, 1, 1).data;
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  };

  // Clear pending crop if user switches away from crop tool
  useEffect(() => {
    if (activeTool !== 'crop') {
      setPendingCrop(null);
    }
  }, [activeTool]);

  // Enter to apply crop, Escape / Delete / Backspace to cancel crop
  useEffect(() => {
    if (!pendingCrop) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (e.key === 'Enter' && !isTyping) {
        e.preventDefault();
        onApplyCrop(pendingCrop);
        setPendingCrop(null);
      } else if (
        e.key === 'Escape' ||
        ((e.key === 'Backspace' || e.key === 'Delete') && !isTyping)
      ) {
        e.preventDefault();
        setPendingCrop(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingCrop, onApplyCrop]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Leave generous room at bottom for the floating tool dock
  const horizPadding = 56;
  const vertPadding = 132;
  const availW = Math.max(200, containerSize.width - horizPadding);
  const availH = Math.max(200, containerSize.height - vertPadding);
  const fitScale = Math.min(availW / doc.width, availH / doc.height, 1);
  const effectiveScale = zoom === 'fit' ? fitScale : zoom;
  const displayW = Math.max(1, Math.round(doc.width * effectiveScale));
  const displayH = Math.max(1, Math.round(doc.height * effectiveScale));

  const getNormalizedPoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: clamp01((clientX - rect.left) / rect.width),
      y: clamp01((clientY - rect.top) / rect.height),
    };
  };

  // Deselect on tool change, so a selected shape does not block drawing on top of it
  const previousToolRef = useRef(activeTool);
  useEffect(() => {
    if (previousToolRef.current === activeTool) return;
    previousToolRef.current = activeTool;
    onSelectChange(null);
  }, [activeTool, onSelectChange]);

  /** With a drawing tool active, presses inside an unselected shape start a new shape instead. */
  const isGrabbable = (id: string) => activeTool === 'pin' || selectedId === id;

  const startShapeDrag = (
    e: React.PointerEvent,
    id: string,
    drag: Pick<ShapeDrag, 'cursor' | 'apply' | 'pinOnClick'>,
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    blurActiveInput();
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    dragMovedRef.current = false;
    setShapeDrag({ id, startX: pt.x, startY: pt.y, ...drag });
    if (!drag.pinOnClick) onSelectChange(id);
    stageRef.current?.setPointerCapture(e.pointerId);
  };

  const startRectDrag = (
    e: React.PointerEvent,
    ann: CropRect & { id: string; kind: string },
    mode: RectDragMode,
  ) => {
    const rect = { x: ann.x, y: ann.y, width: ann.width, height: ann.height };
    startShapeDrag(e, ann.id, {
      cursor: mode === 'move' ? 'move' : RESIZE_CURSOR[mode],
      apply: (dx, dy) => dragRect(rect, mode, dx, dy),
      pinOnClick: mode === 'move' && activeTool === 'pin' && ann.kind !== 'blur',
    });
  };

  const startArrowDrag = (
    e: React.PointerEvent,
    ann: ArrowLine & { id: string },
    mode: ArrowDragMode,
  ) => {
    const line = { x1: ann.x1, y1: ann.y1, x2: ann.x2, y2: ann.y2 };
    startShapeDrag(e, ann.id, {
      cursor: 'move',
      apply: (dx, dy) => dragArrow(line, mode, dx, dy),
      pinOnClick: false,
    });
  };

  const endShapeDrag = (cancelled: boolean) => {
    if (!shapeDrag) return;
    if (dragMovedRef.current) onChangeShape(shapeDrag.id, null);
    else if (shapeDrag.pinOnClick && !cancelled) onAddPin(shapeDrag.startX, shapeDrag.startY);
    setShapeDrag(null);
  };

  const startPointDrag = (e: React.PointerEvent, id: string) => {
    pressRef.current = { x: e.clientX, y: e.clientY };
    dragMovedRef.current = false;
    setDraggingPinId(id);
  };

  const openTextEditor = (id: string) => {
    openedTextRef.current = true;
    setEditingTextId(id);
  };

  const finishTextEditing = (id: string, text: string) => {
    // Enter closes the input, which then blurs, so this can be called twice
    if (editingTextId !== id) return;
    setEditingTextId(null);
    if (!text.trim()) onDropEmptyText(id);
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (draggingPinId) return;
    blurActiveInput();

    const pt = getNormalizedPoint(e.clientX, e.clientY);

    if (activeTool === 'pin') {
      onAddPin(pt.x, pt.y);
      return;
    }

    if (activeTool === 'text') {
      // While typing, a click elsewhere only finishes the current label
      if (editingTextId) return;
      openTextEditor(onAddText(pt.x, pt.y));
      return;
    }

    if (activeTool === 'eyedropper') {
      const hex = sampleHexAt(pt.x, pt.y);
      if (hex) onPickColorHex(hex);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setDraft({
      tool: activeTool,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
    });
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shapeDrag) {
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      const dx = pt.x - shapeDrag.startX;
      const dy = pt.y - shapeDrag.startY;
      if (!dragMovedRef.current) {
        if (Math.hypot(dx * displayW, dy * displayH) < DRAG_THRESHOLD) return;
        dragMovedRef.current = true;
        onSelectChange(shapeDrag.id);
      }
      onChangeShape(shapeDrag.id, shapeDrag.apply(dx, dy));
      return;
    }
    if (activeTool === 'eyedropper' && !draggingPinId) {
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      const hex = sampleHexAt(pt.x, pt.y);
      if (hex) {
        setHoverColor({ hex, x: pt.x * displayW, y: pt.y * displayH });
      }
      return;
    }
    if (draggingPinId) {
      if (!dragMovedRef.current) {
        const { x, y } = pressRef.current;
        if (Math.hypot(e.clientX - x, e.clientY - y) < DRAG_THRESHOLD) return;
        dragMovedRef.current = true;
      }
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      const offset = grabOffsetRef.current;
      onMovePin(draggingPinId, pt.x + offset.x, pt.y + offset.y, false);
      return;
    }
    if (!draft) return;
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    setDraft((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shapeDrag) {
      endShapeDrag(false);
      return;
    }
    if (draggingPinId) {
      if (dragMovedRef.current) {
        const pt = getNormalizedPoint(e.clientX, e.clientY);
        const offset = grabOffsetRef.current;
        onMovePin(draggingPinId, pt.x + offset.x, pt.y + offset.y, true);
      } else if (
        activeTool === 'text' &&
        annotations.some((a) => a.id === draggingPinId && a.kind === 'text')
      ) {
        // A click, not a drag: edit the label
        setEditingTextId(draggingPinId);
      }
      setDraggingPinId(null);
      return;
    }
    if (!draft) return;

    const x = Math.min(draft.x1, draft.x2);
    const y = Math.min(draft.y1, draft.y2);
    const width = Math.abs(draft.x2 - draft.x1);
    const height = Math.abs(draft.y2 - draft.y1);
    const dist = Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1);

    if (draft.tool === 'arrow') {
      if (dist > 0.015) {
        onAddArrow({ x1: draft.x1, y1: draft.y1, x2: draft.x2, y2: draft.y2 });
      } else {
        onSelectChange(
          hitTestShape(
            annotations,
            { x: draft.x1, y: draft.y1 },
            { width: displayW, height: displayH },
          ),
        );
      }
    } else if (width > 0.012 && height > 0.012) {
      if (draft.tool === 'box') {
        onAddBox({ x, y, width, height });
      } else if (draft.tool === 'blur') {
        onAddBlur({ x, y, width, height });
      } else if (draft.tool === 'spotlight') {
        onAddSpotlight({ x, y, width, height });
      } else if (draft.tool === 'crop') {
        setPendingCrop({ x, y, width, height });
      }
    } else if (draft.tool !== 'crop') {
      onSelectChange(
        hitTestShape(
          annotations,
          { x: draft.x1, y: draft.y1 },
          { width: displayW, height: displayH },
        ),
      );
    }
    setDraft(null);
  };

  /** Font size on screen for a label, so it looks the same here as in the export */
  const labelFontSize = (size: TextStyle['size'] | undefined) =>
    (getTextFontSize(doc.width, doc.height, size) * displayW) /
    (doc.width * getExportScale(doc.width, doc.height));

  const selectedAnnotation = annotations.find((a) => a.id === selectedId) ?? null;
  const selectedLabel = selectedAnnotation?.kind === 'text' ? selectedAnnotation : undefined;
  const spotlights = annotations.filter((a) => a.kind === 'spotlight');
  const spotlightAlpha =
    spotlights.length > 0 && spotlights[spotlights.length - 1].kind === 'spotlight'
      ? SPOTLIGHT_DIM_ALPHA[spotlights[spotlights.length - 1].dim ?? 'medium']
      : SPOTLIGHT_DIM_ALPHA.medium;

  const cursorClass =
    activeTool === 'blur'
      ? 'cursor-cell'
      : activeTool === 'text'
        ? 'cursor-text'
        : 'cursor-crosshair';

  return (
    <div className="flex-1 h-full relative overflow-hidden">
      <div
        ref={containerRef}
        className="w-full h-full overflow-auto studio-dot-grid flex items-center justify-center pt-6 pb-24 px-7"
        onClick={(e) => {
          if (e.target === e.currentTarget) onSelectChange(null);
        }}
      >
        {/* Centered Elevated Screenshot Stage */}
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onMouseDown={(e) => {
            // The press that opens a text label would otherwise take focus back from its input
            if (openedTextRef.current) e.preventDefault();
            openedTextRef.current = false;
          }}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={() => endShapeDrag(true)}
          onPointerLeave={() => setHoverColor(null)}
          className={`relative rounded-lg overflow-visible shrink-0 transition-shadow ${cursorClass}`}
          style={{
            width: displayW,
            height: displayH,
            cursor: shapeDrag?.cursor,
            boxShadow:
              '0 22px 54px -14px rgba(0, 0, 0, 0.36), 0 0 0 1px var(--stage-ring)',
          }}
        >
          <img
            src={doc.dataUrl}
            alt={doc.sourceLabel ?? 'Screenshot'}
            draggable={false}
            className="w-full h-full block rounded-lg pointer-events-none select-none"
          />

          {/* Crop Selection Overlay */}
          {(pendingCrop || draft?.tool === 'crop') && (() => {
            const c =
              draft?.tool === 'crop'
                ? {
                    x: Math.min(draft.x1, draft.x2),
                    y: Math.min(draft.y1, draft.y2),
                    width: Math.abs(draft.x2 - draft.x1),
                    height: Math.abs(draft.y2 - draft.y1),
                  }
                : pendingCrop!;
            return (
              <>
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none rounded-lg overflow-hidden"
                  viewBox={`0 0 ${displayW} ${displayH}`}
                >
                  <defs>
                    <mask id="pinsnap-crop-mask">
                      <rect x={0} y={0} width={displayW} height={displayH} fill="#FFFFFF" />
                      <rect
                        x={c.x * displayW}
                        y={c.y * displayH}
                        width={c.width * displayW}
                        height={c.height * displayH}
                        fill="#000000"
                      />
                    </mask>
                  </defs>
                  <rect
                    x={0}
                    y={0}
                    width={displayW}
                    height={displayH}
                    fill="rgba(8, 10, 16, 0.65)"
                    mask="url(#pinsnap-crop-mask)"
                  />
                  <rect
                    x={c.x * displayW}
                    y={c.y * displayH}
                    width={c.width * displayW}
                    height={c.height * displayH}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                  />
                </svg>

                {pendingCrop && !draft && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute z-30 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#14171F]/95 border border-white/15 shadow-xl"
                    style={{
                      left: `${Math.min(72, Math.max(4, pendingCrop.x * 100))}%`,
                      top: `${Math.min(88, (pendingCrop.y + pendingCrop.height) * 100 + 2)}%`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onApplyCrop(pendingCrop);
                        setPendingCrop(null);
                      }}
                      className="h-6 px-2.5 rounded-md bg-[#F43F5E] hover:bg-[#E11D48] text-white text-[11.5px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Apply Crop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingCrop(null)}
                      className="h-6 px-2 rounded-md bg-white/10 hover:bg-white/18 text-white/85 text-[11.5px] font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>Cancel</span>
                    </button>
                  </div>
                )}
              </>
            );
          })()}

          {/* Spotlight Dimming Scrim (illuminates spotlighted areas, dims everything else) */}
          {(annotations.some((a) => a.kind === 'spotlight') || draft?.tool === 'spotlight') && (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none rounded-lg overflow-hidden"
              viewBox={`0 0 ${displayW} ${displayH}`}
            >
              <defs>
                <mask id="pinsnap-spotlight-mask">
                  <rect x={0} y={0} width={displayW} height={displayH} fill="#FFFFFF" />
                  {annotations.map((ann) =>
                    ann.kind === 'spotlight' ? (
                      <rect
                        key={ann.id}
                        x={ann.x * displayW}
                        y={ann.y * displayH}
                        width={ann.width * displayW}
                        height={ann.height * displayH}
                        rx={8}
                        fill="#000000"
                      />
                    ) : null,
                  )}
                  {draft && draft.tool === 'spotlight' && (
                    <rect
                      x={Math.min(draft.x1, draft.x2) * displayW}
                      y={Math.min(draft.y1, draft.y2) * displayH}
                      width={Math.abs(draft.x2 - draft.x1) * displayW}
                      height={Math.abs(draft.y2 - draft.y1) * displayH}
                      rx={8}
                      fill="#000000"
                    />
                  )}
                </mask>
              </defs>
              <rect
                x={0}
                y={0}
                width={displayW}
                height={displayH}
                fill={`rgba(4, 6, 12, ${spotlightAlpha})`}
                mask="url(#pinsnap-spotlight-mask)"
              />
              {draft && draft.tool === 'spotlight' && (
                <rect
                  x={Math.min(draft.x1, draft.x2) * displayW}
                  y={Math.min(draft.y1, draft.y2) * displayH}
                  width={Math.abs(draft.x2 - draft.x1) * displayW}
                  height={Math.abs(draft.y2 - draft.y1) * displayH}
                  rx={8}
                  fill="rgba(255, 255, 255, 0.08)"
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                />
              )}
            </svg>
          )}

          {/* Live dimension badge while dragging Spotlight */}
          {draft && draft.tool === 'spotlight' && (
            <div
              className="absolute pointer-events-none z-30 px-2 py-0.5 rounded bg-[#14171F]/95 border border-white/25 text-white text-[11px] font-mono tabular-nums shadow-lg"
              style={{
                left: `${Math.min(82, Math.min(draft.x1, draft.x2) * 100)}%`,
                top: `${Math.max(1, Math.min(draft.y1, draft.y2) * 100 - 5)}%`,
              }}
            >
              {Math.round(Math.abs(draft.x2 - draft.x1) * doc.width)} ×{' '}
              {Math.round(Math.abs(draft.y2 - draft.y1) * doc.height)}
            </div>
          )}

          {/* Interactive Spotlight borders (drag to move, edges to resize, Delete to remove) */}
          {annotations
            .filter((a) => a.kind === 'spotlight')
            .map((ann) => {
              if (ann.kind !== 'spotlight') return null;
              const isSelected = selectedId === ann.id;
              return (
                <div
                  key={ann.id}
                  onPointerDown={(e) => startRectDrag(e, ann, 'move')}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (activeTool !== 'pin') onDeleteAnnotation(ann.id);
                  }}
                  title="Spotlight region (drag to move, Delete to remove)"
                  className={`absolute rounded-lg transition-shadow ${
                    isGrabbable(ann.id) ? 'cursor-move' : 'pointer-events-none'
                  }`}
                  style={{
                    left: `${ann.x * 100}%`,
                    top: `${ann.y * 100}%`,
                    width: `${ann.width * 100}%`,
                    height: `${ann.height * 100}%`,
                    backgroundColor:
                      ann.border === false ? 'transparent' : 'rgba(255, 255, 255, 0.05)',
                    boxShadow: isSelected
                      ? '0 0 0 2.5px #F43F5E, 0 8px 28px rgba(0, 0, 0, 0.55)'
                      : ann.border === false
                        ? 'none'
                        : '0 0 0 2px rgba(255, 255, 255, 0.88), 0 8px 28px rgba(0, 0, 0, 0.55)',
                  }}
                >
                  <ResizeHandles
                    showCorners={isSelected}
                    onStart={(e, mode) => startRectDrag(e, ann, mode)}
                  />
                </div>
              );
            })}

          {/* Blur / Redact Overlays */}
          {annotations
            .filter((a) => a.kind === 'blur')
            .map((ann) => {
              if (ann.kind !== 'blur') return null;
              const isSelected = selectedId === ann.id;
              const style = ann.style ?? 'solid';
              const solidColor = ann.color ?? REDACTION_COLOR;
              return (
                <div
                  key={ann.id}
                  onPointerDown={(e) => startRectDrag(e, ann, 'move')}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onDeleteAnnotation(ann.id);
                  }}
                  title="Redacted area (drag to move, double-click or Delete to remove)"
                  className="absolute transition-shadow cursor-move overflow-visible"
                  style={{
                    left: `${ann.x * 100}%`,
                    top: `${ann.y * 100}%`,
                    width: `${ann.width * 100}%`,
                    height: `${ann.height * 100}%`,
                    backgroundColor:
                      style === 'solid'
                        ? solidColor
                        : style === 'blur'
                          ? 'rgba(15, 23, 42, 0.16)'
                          : 'transparent',
                    backdropFilter: style === 'blur' ? 'blur(12px)' : undefined,
                    WebkitBackdropFilter: style === 'blur' ? 'blur(12px)' : undefined,
                    boxShadow: isSelected
                      ? '0 0 0 2px #F43F5E'
                      : 'inset 0 0 0 1px rgba(255,255,255,0.28)',
                  }}
                >
                  {style === 'pixel' && (
                    <PixelRedactPreview
                      key={samplerReady}
                      source={samplerCanvasRef.current}
                      x={ann.x}
                      y={ann.y}
                      width={ann.width}
                      height={ann.height}
                    />
                  )}
                  <ResizeHandles
                    showCorners={isSelected}
                    onStart={(e, mode) => startRectDrag(e, ann, mode)}
                  />
                </div>
              );
            })}

          {/* Pixel-accurate Vector SVG Layer for Boxes & Arrows */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
            viewBox={`0 0 ${displayW} ${displayH}`}
          >
            {annotations.map((ann) => {
              if (ann.kind === 'box') {
                const isHighlighted = hoveredId === ann.id || selectedId === ann.id;
                const baseStroke = BOX_STROKE_PX[ann.stroke ?? 'm'];
                return (
                  <rect
                    key={ann.id}
                    x={ann.x * displayW}
                    y={ann.y * displayH}
                    width={ann.width * displayW}
                    height={ann.height * displayH}
                    rx={6}
                    fill={(ann.fill ?? 'tint') === 'tint' ? `${ann.color}1C` : 'none'}
                    stroke={ann.color}
                    strokeWidth={isHighlighted ? baseStroke + 0.9 : baseStroke}
                  />
                );
              }
              if (ann.kind === 'arrow') {
                const x1 = ann.x1 * displayW;
                const y1 = ann.y1 * displayH;
                const x2 = ann.x2 * displayW;
                const y2 = ann.y2 * displayH;
                const angle = Math.atan2(y2 - y1, x2 - x1);
                const strokePx = ARROW_STROKE_PX[ann.stroke ?? 'm'];
                const head = 13 + strokePx * 0.9;
                const lineEndX = x2 - Math.cos(angle) * (head * 0.6);
                const lineEndY = y2 - Math.sin(angle) * (head * 0.6);
                const ax1 = x2 - head * Math.cos(angle - Math.PI / 6);
                const ay1 = y2 - head * Math.sin(angle - Math.PI / 6);
                const ax2 = x2 - head * Math.cos(angle + Math.PI / 6);
                const ay2 = y2 - head * Math.sin(angle + Math.PI / 6);
                const dash = ann.dashed ? `${strokePx * 2.6} ${strokePx * 1.9}` : undefined;

                return (
                  <g key={ann.id}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={lineEndX}
                      y2={lineEndY}
                      stroke="#FFFFFF"
                      strokeWidth={strokePx + 2.8}
                      strokeLinecap="round"
                      strokeDasharray={dash}
                      opacity={0.92}
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={lineEndX}
                      y2={lineEndY}
                      stroke={ann.color}
                      strokeWidth={strokePx}
                      strokeLinecap="round"
                      strokeDasharray={dash}
                    />
                    <polygon
                      points={`${x2},${y2} ${ax1},${ay1} ${ax2},${ay2}`}
                      fill={ann.color}
                      stroke="#FFFFFF"
                      strokeWidth={1.6}
                      strokeLinejoin="round"
                    />
                    <line
                      data-arrow={ann.id}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="transparent"
                      strokeWidth={18}
                      strokeLinecap="round"
                      style={{
                        pointerEvents: isGrabbable(ann.id) ? 'stroke' : 'none',
                        cursor: 'move',
                      }}
                      onPointerDown={(e) => startArrowDrag(e, ann, 'move')}
                    />
                  </g>
                );
              }
              return null;
            })}

            {/* Live Drag Draft */}
            {draft && draft.tool === 'box' && (
              <rect
                x={Math.min(draft.x1, draft.x2) * displayW}
                y={Math.min(draft.y1, draft.y2) * displayH}
                width={Math.abs(draft.x2 - draft.x1) * displayW}
                height={Math.abs(draft.y2 - draft.y1) * displayH}
                rx={6}
                fill={`${activeColor}18`}
                stroke={activeColor}
                strokeWidth={2.5}
                strokeDasharray="6 4"
              />
            )}

            {draft && draft.tool === 'blur' && (
              <rect
                x={Math.min(draft.x1, draft.x2) * displayW}
                y={Math.min(draft.y1, draft.y2) * displayH}
                width={Math.abs(draft.x2 - draft.x1) * displayW}
                height={Math.abs(draft.y2 - draft.y1) * displayH}
                rx={6}
                fill="rgba(15, 23, 42, 0.25)"
                stroke="#94A3B8"
                strokeWidth={2}
                strokeDasharray="5 4"
              />
            )}

            {draft && draft.tool === 'arrow' && (
              <line
                x1={draft.x1 * displayW}
                y1={draft.y1 * displayH}
                x2={draft.x2 * displayW}
                y2={draft.y2 * displayH}
                stroke={activeColor}
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray="6 4"
              />
            )}
          </svg>

          {/* Box hit areas: drag to move, edges and corners to resize */}
          {annotations.map((ann) => {
            if (ann.kind !== 'box') return null;
            return (
              <div
                key={`hit-${ann.id}`}
                data-box={ann.id}
                onPointerDown={(e) => startRectDrag(e, ann, 'move')}
                className={`absolute ${
                  isGrabbable(ann.id) ? 'cursor-move' : 'pointer-events-none'
                }`}
                style={{
                  left: `${ann.x * 100}%`,
                  top: `${ann.y * 100}%`,
                  width: `${ann.width * 100}%`,
                  height: `${ann.height * 100}%`,
                }}
              >
                <ResizeHandles
                  showCorners={selectedId === ann.id}
                  onStart={(e, mode) => startRectDrag(e, ann, mode)}
                />
              </div>
            );
          })}

          {/* Arrow end handles */}
          {annotations.map((ann) => {
            if (ann.kind !== 'arrow' || selectedId !== ann.id) return null;
            return (['start', 'end'] as const).map((end) => (
              <div
                key={`${end}-${ann.id}`}
                onPointerDown={(e) => startArrowDrag(e, ann, end)}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-move"
                style={{
                  left: `${(end === 'start' ? ann.x1 : ann.x2) * 100}%`,
                  top: `${(end === 'start' ? ann.y1 : ann.y2) * 100}%`,
                }}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-white border-2 border-[#F43F5E] shadow-md" />
              </div>
            ));
          })}

          {/* Interactive Box corner badges */}
          {annotations.map((ann) => {
            if (ann.kind !== 'box' || typeof ann.pinNumber !== 'number') return null;
            const isHovered = hoveredId === ann.id;
            return (
              <button
                key={`badge-${ann.id}`}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  blurActiveInput();
                  onSelectChange(ann.id);
                }}
                onMouseEnter={() => onHoverChange(ann.id)}
                onMouseLeave={() => onHoverChange(null)}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full text-white text-[11px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white shadow-md cursor-pointer transition-transform ${
                  isHovered ? 'pin-pulse scale-110' : ''
                }`}
                style={{
                  left: `${ann.x * 100}%`,
                  top: `${ann.y * 100}%`,
                  backgroundColor: ann.color,
                }}
              >
                {ann.pinNumber}
              </button>
            );
          })}

          {/* Inline Editable & Draggable Text Labels */}
          {annotations.map((ann) => {
            if (ann.kind !== 'text') return null;
            const isEditing = editingTextId === ann.id;
            const paint = getTextPaint(ann.color, ann.look);
            const halo = paint.halo
              ? [0, 45, 90, 135, 180, 225, 270, 315]
                  .map((deg) => {
                    const rad = (deg * Math.PI) / 180;
                    return `${Math.cos(rad) * 0.1}em ${Math.sin(rad) * 0.1}em 0 ${paint.halo}`;
                  })
                  .join(', ')
              : undefined;
            const isSelected = selectedId === ann.id;

            return (
              <div
                key={ann.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectChange(ann.id);
                  if (!isEditing) {
                    blurActiveInput();
                    const pt = getNormalizedPoint(e.clientX, e.clientY);
                    grabOffsetRef.current = { x: ann.x - pt.x, y: ann.y - pt.y };
                    startPointDrag(e, ann.id);
                    stageRef.current?.setPointerCapture(e.pointerId);
                  }
                }}
                // Not onDoubleClick: the drag's pointer capture sends that event to the stage
                onMouseDown={(e) => {
                  if (e.detail === 2 && !isEditing) openTextEditor(ann.id);
                }}
                data-label={ann.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 font-semibold cursor-grab active:cursor-grabbing"
                style={{
                  left: `${ann.x * 100}%`,
                  top: `${ann.y * 100}%`,
                  fontSize: labelFontSize(ann.size),
                  lineHeight: 1,
                  padding: `${TEXT_LAYOUT.padY}em ${TEXT_LAYOUT.padX}em`,
                  borderRadius: `${TEXT_LAYOUT.radius}em`,
                  color: paint.text,
                  textShadow: halo,
                  backgroundColor: paint.fill ?? 'transparent',
                  boxShadow: paint.border
                    ? `0 0 0 ${TEXT_LAYOUT.border}em ${paint.border}, 0 0.15em 0.6em rgba(0, 0, 0, 0.4)`
                    : undefined,
                  outline: isSelected ? '1.5px dashed #F43F5E' : undefined,
                  outlineOffset: '0.3em',
                }}
              >
                {isEditing ? (
                  <input
                    autoFocus
                    type="text"
                    value={ann.text}
                    placeholder="Type label…"
                    size={Math.max(8, ann.text.length + 1)}
                    onChange={(e) => onUpdateText(ann.id, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.key === 'Enter' || e.key === 'Escape') {
                        e.stopPropagation();
                        finishTextEditing(ann.id, ann.text);
                      }
                    }}
                    onBlur={() => finishTextEditing(ann.id, ann.text)}
                    className="block bg-transparent p-0 text-center placeholder:text-current placeholder:opacity-60 outline-none font-semibold select-text"
                    style={
                      {
                        font: 'inherit',
                        color: 'inherit',
                        lineHeight: 1.2,
                        margin: '-0.1em 0',
                        // Grow with the text; browsers without this use the size attribute
                        fieldSizing: 'content',
                      } as React.CSSProperties
                    }
                  />
                ) : (
                  <span className="block whitespace-pre">{ann.text || 'Label'}</span>
                )}
              </div>
            );
          })}

          {/* Style controls for the selected label */}
          {selectedLabel?.kind === 'text' && !draggingPinId && (
            <div
              className="absolute z-30 -translate-x-1/2"
              style={{
                // Half the bar's width, so it stays over the screenshot near the sides
                left: Math.max(
                  Math.min(190, displayW / 2),
                  Math.min(displayW - Math.min(190, displayW / 2), selectedLabel.x * displayW),
                ),
                top: (() => {
                  const gap = labelFontSize(selectedLabel.size) * 0.9 + 14;
                  const above = selectedLabel.y * displayH - gap - 38;
                  return above >= 0 ? above : selectedLabel.y * displayH + gap;
                })(),
              }}
            >
              <TextStyleBar
                label={selectedLabel}
                onChange={(patch) => onStyleText(selectedLabel.id, patch)}
                onDelete={() => {
                  setEditingTextId(null);
                  onDeleteAnnotation(selectedLabel.id);
                }}
              />
            </div>
          )}

          {/* Style controls for the selected Box, Arrow, Redact, Spotlight, or Pin */}
          {selectedAnnotation &&
            selectedAnnotation.kind !== 'text' &&
            !shapeDrag &&
            !draggingPinId &&
            (() => {
              let cx: number;
              let topY: number;
              let bottomY: number;
              if (selectedAnnotation.kind === 'arrow') {
                cx = ((selectedAnnotation.x1 + selectedAnnotation.x2) / 2) * displayW;
                topY = Math.min(selectedAnnotation.y1, selectedAnnotation.y2) * displayH;
                bottomY = Math.max(selectedAnnotation.y1, selectedAnnotation.y2) * displayH;
              } else if (selectedAnnotation.kind === 'pin') {
                cx = selectedAnnotation.x * displayW;
                topY = selectedAnnotation.y * displayH - 18;
                bottomY = selectedAnnotation.y * displayH + 18;
              } else {
                cx = (selectedAnnotation.x + selectedAnnotation.width / 2) * displayW;
                topY = selectedAnnotation.y * displayH;
                bottomY = (selectedAnnotation.y + selectedAnnotation.height) * displayH;
              }
              const halfW = Math.min(185, displayW / 2);
              const left = Math.max(halfW, Math.min(displayW - halfW, cx));
              const above = topY - 48;
              const top = above >= 4 ? above : Math.min(displayH - 44, bottomY + 12);
              return (
                <div
                  className="absolute z-30 -translate-x-1/2"
                  style={{ left, top }}
                >
                  <AnnotationStyleBar
                    annotation={selectedAnnotation}
                    onChange={(patch) => onStyleAnnotation(selectedAnnotation.id, patch)}
                    onDelete={() => onDeleteAnnotation(selectedAnnotation.id)}
                  />
                </div>
              );
            })()}

          {/* Live Eyedropper Swatch Pill */}
          {activeTool === 'eyedropper' && hoverColor && (
            <div
              className="absolute pointer-events-none z-30 flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#14171F]/95 border border-white/15 shadow-xl text-white text-[11.5px] font-mono tabular-nums"
              style={{
                left: Math.min(displayW - 96, hoverColor.x + 14),
                top: Math.max(8, hoverColor.y - 34),
              }}
            >
              <span
                className="w-3.5 h-3.5 rounded-full ring-1 ring-white/80 shrink-0"
                style={{ backgroundColor: hoverColor.hex }}
              />
              <span>{hoverColor.hex}</span>
            </div>
          )}

          {/* Draggable Numbered Pins */}
          {annotations.map((ann) => {
            if (ann.kind !== 'pin') return null;
            const isHovered = hoveredId === ann.id;
            const isSelected = selectedId === ann.id;

            return (
              <button
                key={ann.id}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  blurActiveInput();
                  onSelectChange(ann.id);
                  grabOffsetRef.current = { x: 0, y: 0 };
                  startPointDrag(e, ann.id);
                  stageRef.current?.setPointerCapture(e.pointerId);
                }}
                onMouseEnter={() => onHoverChange(ann.id)}
                onMouseLeave={() => onHoverChange(null)}
                title={
                  ann.note ? `Pin #${ann.number}: ${ann.note}` : `Pin #${ann.number} (drag to move)`
                }
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full text-white text-[12px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white shadow-lg transition-transform ${
                  draggingPinId === ann.id
                    ? 'cursor-grabbing scale-115'
                    : 'cursor-grab hover:scale-110'
                } ${isHovered ? 'pin-pulse' : ''}`}
                style={{
                  left: `${ann.x * 100}%`,
                  top: `${ann.y * 100}%`,
                  backgroundColor: ann.color,
                  boxShadow: isSelected
                    ? `0 0 0 3px rgba(255,255,255,0.9), 0 0 0 5px ${ann.color}`
                    : '0 4px 12px rgba(0, 0, 0, 0.35)',
                }}
              >
                {ann.number}
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Studio Tool Dock with Live Beginner Hint */}
      <ToolDock
        activeTool={activeTool}
        onSelectTool={onSelectTool}
        activeColor={activeColor}
        onSelectColor={onSelectColor}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={onUndo}
        onRedo={onRedo}
        hasSelection={Boolean(selectedId)}
      />
    </div>
  );
}
