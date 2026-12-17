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
