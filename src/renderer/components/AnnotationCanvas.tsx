import React, { useEffect, useRef, useState } from 'react';
import { clamp01 } from '@shared/pins';
import type { AccentColor, Annotation, ImageDocument, ToolType } from '@shared/types';

interface AnnotationCanvasProps {
  doc: ImageDocument;
  annotations: Annotation[];
  activeTool: ToolType;
  activeColor: AccentColor;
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
  onDeleteAnnotation: (id: string) => void;
}

interface DraftShape {
  tool: 'box' | 'arrow' | 'blur';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function AnnotationCanvas({
  doc,
  annotations,
  activeTool,
  activeColor,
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
  onDeleteAnnotation,
}: AnnotationCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [draft, setDraft] = useState<DraftShape | null>(null);
  const [draggingPinId, setDraggingPinId] = useState<string | null>(null);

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

  // Compute display dimensions
  const padding = 56;
  const availW = Math.max(200, containerSize.width - padding);
  const availH = Math.max(200, containerSize.height - padding);
  const fitScale = Math.min(availW / doc.width, availH / doc.height, 1);
  const effectiveScale = zoom === 'fit' ? fitScale : zoom;
  const displayW = Math.max(120, Math.round(doc.width * effectiveScale));
  const displayH = Math.max(120, Math.round(doc.height * effectiveScale));

  const getNormalizedPoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: clamp01((clientX - rect.left) / rect.width),
      y: clamp01((clientY - rect.top) / rect.height),
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (draggingPinId) return;

    const pt = getNormalizedPoint(e.clientX, e.clientY);

    if (activeTool === 'pin') {
      onAddPin(pt.x, pt.y);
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
    if (draggingPinId) {
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      onMovePin(draggingPinId, pt.x, pt.y, false);
      return;
    }
    if (!draft) return;
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    setDraft((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingPinId) {
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      onMovePin(draggingPinId, pt.x, pt.y, true);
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
      }
    } else if (width > 0.012 && height > 0.012) {
      if (draft.tool === 'box') {
        onAddBox({ x, y, width, height });
      } else if (draft.tool === 'blur') {
        onAddBlur({ x, y, width, height });
      }
    }
    setDraft(null);
  };

  const cursorClass =
    activeTool === 'pin'
      ? 'cursor-crosshair'
      : activeTool === 'blur'
        ? 'cursor-cell'
        : 'cursor-crosshair';

  return (
    <div
      ref={containerRef}
      className="flex-1 h-full overflow-auto studio-dot-grid flex items-center justify-center p-7 relative"
      onClick={(e) => {
        if (e.target === e.currentTarget) onSelectChange(null);
      }}
    >
      {/* Centered Elevated Screenshot Stage */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        className={`relative rounded-lg overflow-visible shrink-0 transition-shadow ${cursorClass}`}
        style={{
          width: displayW,
          height: displayH,
          boxShadow:
            '0 20px 50px -12px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(128, 128, 140, 0.18)',
        }}
      >
        <img
          src={doc.dataUrl}
          alt={doc.sourceLabel ?? 'Screenshot'}
          draggable={false}
          className="w-full h-full block rounded-lg pointer-events-none select-none"
        />

        {/* Blur / Redact Overlays */}
        {annotations
          .filter((a) => a.kind === 'blur')
          .map((ann) => {
            if (ann.kind !== 'blur') return null;
            const isSelected = selectedId === ann.id;
            return (
              <div
                key={ann.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectChange(ann.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onDeleteAnnotation(ann.id);
                }}
                title="Blur region (double-click or Delete to remove)"
                className="absolute rounded-md transition-all cursor-pointer group"
                style={{
                  left: `${ann.x * 100}%`,
                  top: `${ann.y * 100}%`,
                  width: `${ann.width * 100}%`,
                  height: `${ann.height * 100}%`,
                  backdropFilter: `blur(${ann.intensity}px)`,
                  WebkitBackdropFilter: `blur(${ann.intensity}px)`,
                  backgroundColor: 'rgba(15, 23, 42, 0.14)',
                  boxShadow: isSelected
                    ? '0 0 0 2px #F43F5E'
                    : 'inset 0 0 0 1px rgba(255,255,255,0.28)',
                }}
              />
            );
          })}

        {/* Vector SVG Layer for Boxes & Arrows (+ live draft) */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
        >
          {annotations.map((ann) => {
            if (ann.kind === 'box') {
              const isHighlighted = hoveredId === ann.id || selectedId === ann.id;
              return (
                <rect
                  key={ann.id}
                  x={ann.x * 1000}
                  y={ann.y * 1000}
                  width={ann.width * 1000}
                  height={ann.height * 1000}
                  rx={6}
                  fill={`${ann.color}1C`}
                  stroke={ann.color}
                  strokeWidth={isHighlighted ? 4 : 2.5}
                  vectorEffect="non-scaling-stroke"
                />
              );
            }
            if (ann.kind === 'arrow') {
              const x1 = ann.x1 * displayW;
              const y1 = ann.y1 * displayH;
              const x2 = ann.x2 * displayW;
              const y2 = ann.y2 * displayH;
              const angle = Math.atan2(y2 - y1, x2 - x1);
              const head = 13;
              const ax1 = ((x2 - head * Math.cos(angle - Math.PI / 6)) / displayW) * 1000;
              const ay1 = ((y2 - head * Math.sin(angle - Math.PI / 6)) / displayH) * 1000;
              const ax2 = ((x2 - head * Math.cos(angle + Math.PI / 6)) / displayW) * 1000;
              const ay2 = ((y2 - head * Math.sin(angle + Math.PI / 6)) / displayH) * 1000;

              return (
                <g key={ann.id}>
                  <line
                    x1={ann.x1 * 1000}
                    y1={ann.y1 * 1000}
                    x2={ann.x2 * 1000}
                    y2={ann.y2 * 1000}
                    stroke="#FFFFFF"
                    strokeWidth={6}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    opacity={0.9}
                  />
                  <line
                    x1={ann.x1 * 1000}
                    y1={ann.y1 * 1000}
                    x2={ann.x2 * 1000}
                    y2={ann.y2 * 1000}
                    stroke={ann.color}
                    strokeWidth={3.2}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <polygon
                    points={`${ann.x2 * 1000},${ann.y2 * 1000} ${ax1},${ay1} ${ax2},${ay2}`}
                    fill={ann.color}
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              );
            }
            return null;
          })}

          {/* Live Drag Draft */}
          {draft && draft.tool === 'box' && (
            <rect
              x={Math.min(draft.x1, draft.x2) * 1000}
              y={Math.min(draft.y1, draft.y2) * 1000}
              width={Math.abs(draft.x2 - draft.x1) * 1000}
              height={Math.abs(draft.y2 - draft.y1) * 1000}
              rx={6}
              fill={`${activeColor}18`}
              stroke={activeColor}
              strokeWidth={2.5}
              strokeDasharray="6 4"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {draft && draft.tool === 'blur' && (
            <rect
              x={Math.min(draft.x1, draft.x2) * 1000}
              y={Math.min(draft.y1, draft.y2) * 1000}
              width={Math.abs(draft.x2 - draft.x1) * 1000}
              height={Math.abs(draft.y2 - draft.y1) * 1000}
              rx={6}
              fill="rgba(15, 23, 42, 0.25)"
              stroke="#94A3B8"
              strokeWidth={2}
              strokeDasharray="5 4"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {draft && draft.tool === 'arrow' && (
            <line
              x1={draft.x1 * 1000}
              y1={draft.y1 * 1000}
              x2={draft.x2 * 1000}
              y2={draft.y2 * 1000}
              stroke={activeColor}
              strokeWidth={3}
              strokeLinecap="round"
              strokeDasharray="6 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {/* Interactive Box corner badges & clickable areas */}
        {annotations.map((ann) => {
          if (ann.kind !== 'box' || typeof ann.pinNumber !== 'number') return null;
          const isHovered = hoveredId === ann.id;
          return (
            <button
              key={`badge-${ann.id}`}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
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
                onSelectChange(ann.id);
                setDraggingPinId(ann.id);
                stageRef.current?.setPointerCapture(e.pointerId);
              }}
              onMouseEnter={() => onHoverChange(ann.id)}
              onMouseLeave={() => onHoverChange(null)}
              title={ann.note ? `Pin #${ann.number}: ${ann.note}` : `Pin #${ann.number} (drag to move)`}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full text-white text-[12px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white shadow-lg transition-transform ${
                draggingPinId === ann.id ? 'cursor-grabbing scale-115' : 'cursor-grab hover:scale-110'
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

      {/* Subtle bottom-left dimension pill */}
      <div
        className="fixed bottom-3 left-3 px-2 py-1 rounded-md text-[11px] font-medium tabular-nums pointer-events-none border"
        style={{
          backgroundColor: 'var(--surface-panel)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        {doc.width} × {doc.height} px
        {doc.sourceLabel ? ` · ${doc.sourceLabel}` : ''}
      </div>
    </div>
  );
}
