import type { CropRect } from './crop';
import type { Annotation } from './types';

export type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
export type RectDragMode = ResizeHandle | 'move';

/** Same minimum a region needs when it is first drawn. */
export const MIN_REGION_SIZE = 0.012;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Moves or resizes a normalized rect by a pointer delta, keeping it inside the image. */
export function dragRect(rect: CropRect, mode: RectDragMode, dx: number, dy: number): CropRect {
  if (mode === 'move') {
    return {
      ...rect,
      x: clamp(rect.x + dx, 0, 1 - rect.width),
      y: clamp(rect.y + dy, 0, 1 - rect.height),
    };
  }

  let left = rect.x;
  let top = rect.y;
  let right = rect.x + rect.width;
  let bottom = rect.y + rect.height;

  if (mode.includes('w')) left = clamp(left + dx, 0, right - MIN_REGION_SIZE);
  if (mode.includes('e')) right = clamp(right + dx, left + MIN_REGION_SIZE, 1);
  if (mode.includes('n')) top = clamp(top + dy, 0, bottom - MIN_REGION_SIZE);
  if (mode.includes('s')) bottom = clamp(bottom + dy, top + MIN_REGION_SIZE, 1);

  return { x: left, y: top, width: right - left, height: bottom - top };
}

export interface ArrowLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export type ArrowDragMode = 'start' | 'end' | 'move';

/** Moves an arrow or one of its ends, keeping it inside the image. */
export function dragArrow(a: ArrowLine, mode: ArrowDragMode, dx: number, dy: number): ArrowLine {
  if (mode === 'move') {
    const mx = clamp(dx, -Math.min(a.x1, a.x2), 1 - Math.max(a.x1, a.x2));
    const my = clamp(dy, -Math.min(a.y1, a.y2), 1 - Math.max(a.y1, a.y2));
    return { x1: a.x1 + mx, y1: a.y1 + my, x2: a.x2 + mx, y2: a.y2 + my };
  }
  return mode === 'start'
    ? { ...a, x1: clamp(a.x1 + dx, 0, 1), y1: clamp(a.y1 + dy, 0, 1) }
    : { ...a, x2: clamp(a.x2 + dx, 0, 1), y2: clamp(a.y2 + dy, 0, 1) };
}

function pointToSegmentDistPx(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function pointInRect(px: number, py: number, rect: CropRect): boolean {
  return (
    px >= rect.x &&
    px <= rect.x + rect.width &&
    py >= rect.y &&
    py <= rect.y + rect.height
  );
}

/**
 * Returns the topmost shape annotation (arrow, box, blur, spotlight) at a normalized point.
 * Matches the canvas paint order (boxes/arrows above blurs above spotlights).
 */
export function hitTestShape(
  annotations: Annotation[],
  point: { x: number; y: number },
  stage: { width: number; height: number },
  arrowTolerancePx = 10,
): string | null {
  const px = point.x * stage.width;
  const py = point.y * stage.height;

  // Top layer: arrows and boxes in reverse paint order
  for (let i = annotations.length - 1; i >= 0; i -= 1) {
    const ann = annotations[i];
    if (ann.kind === 'arrow') {
      const dist = pointToSegmentDistPx(
        px,
        py,
        ann.x1 * stage.width,
        ann.y1 * stage.height,
        ann.x2 * stage.width,
        ann.y2 * stage.height,
      );
      if (dist <= arrowTolerancePx) return ann.id;
    } else if (ann.kind === 'box') {
      if (pointInRect(point.x, point.y, ann)) return ann.id;
    }
  }

  // Middle layer: blur / redaction rects
  for (let i = annotations.length - 1; i >= 0; i -= 1) {
    const ann = annotations[i];
    if (ann.kind === 'blur' && pointInRect(point.x, point.y, ann)) {
      return ann.id;
    }
  }

  // Bottom layer: spotlight rects
  for (let i = annotations.length - 1; i >= 0; i -= 1) {
    const ann = annotations[i];
    if (ann.kind === 'spotlight' && pointInRect(point.x, point.y, ann)) {
      return ann.id;
    }
  }

  return null;
}
