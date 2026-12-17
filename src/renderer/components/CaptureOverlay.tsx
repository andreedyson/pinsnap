import React, { useEffect, useState } from 'react';
import type { CaptureSourcePayload } from '@shared/types';

export function CaptureOverlay() {
  const [source, setSource] = useState<CaptureSourcePayload | null>(null);
  const [drag, setDrag] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  useEffect(() => {
    const off = window.pinsnap?.onCaptureOverlayData((payload) => {
      setSource(payload);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void window.pinsnap?.completeRegionCapture(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      off?.();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x1: e.clientX, y1: e.clientY, x2: e.clientX, y2: e.clientY });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    setDrag((prev) => (prev ? { ...prev, x2: e.clientX, y2: e.clientY } : null));
  };

  const handlePointerUp = () => {
    if (!drag) return;
    const x = Math.min(drag.x1, drag.x2);
    const y = Math.min(drag.y1, drag.y2);
    const width = Math.abs(drag.x2 - drag.x1);
    const height = Math.abs(drag.y2 - drag.y1);
    setDrag(null);
    void window.pinsnap?.completeRegionCapture(
      width >= 6 && height >= 6 ? { x, y, width, height } : null,
    );
  };

  const sel = drag
    ? {
        x: Math.min(drag.x1, drag.x2),
        y: Math.min(drag.y1, drag.y2),
        width: Math.abs(drag.x2 - drag.x1),
        height: Math.abs(drag.y2 - drag.y1),
      }
    : null;

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="fixed inset-0 cursor-crosshair select-none overflow-hidden bg-black/45"
    >
      {source && (
        <img
          src={source.dataUrl}
          alt="Screen"
          draggable={false}
          className="fixed inset-0 w-full h-full object-cover pointer-events-none opacity-85"
        />
      )}

      {/* Dimming scrim */}
      <div className="fixed inset-0 bg-black/45 pointer-events-none" />

      {/* Top instruction pill */}
      {!sel && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[#111318]/90 text-white text-[12.5px] font-medium border border-white/15 shadow-lg pointer-events-none">
          Drag to capture a region · Press <kbd className="font-mono px-1 rounded bg-white/15">Esc</kbd> to cancel
        </div>
      )}

      {/* Active Selection Cutout */}
      {sel && sel.width > 2 && sel.height > 2 && (
        <div
          className="fixed pointer-events-none border-2 border-[#F43F5E] shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
          style={{
            left: sel.x,
            top: sel.y,
            width: sel.width,
            height: sel.height,
          }}
        >
          <div className="absolute -top-7 left-0 px-2 py-0.5 rounded bg-[#111318]/92 text-white text-[11px] font-mono tabular-nums border border-white/15 whitespace-nowrap">
            {Math.round(sel.width)} × {Math.round(sel.height)} px
          </div>
        </div>
      )}
    </div>
  );
}
