import type { CropRect } from './crop';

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
