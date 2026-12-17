import { clamp01, renumberAnnotations } from './pins';
import type { Annotation } from './types';

export interface CropRect {
  /** Normalized 0..1 coordinates */
  x: number;
  y: number;
  width: number;
  height: number;
}

function remapX(x: number, rect: CropRect): number {
  return (x - rect.x) / rect.width;
}

function remapY(y: number, rect: CropRect): number {
  return (y - rect.y) / rect.height;
}

/**
 * Remaps existing annotations into a cropped coordinate space.
 * - Drops pins/shapes that fall completely outside the crop rectangle.
 * - Clips partially overlapping boxes/blurs/spotlights cleanly to [0, 1].
 * - Auto-renumbers remaining pins 1..N.
 */
export function remapAnnotationsForCrop(
  annotations: Annotation[],
  rect: CropRect,
): Annotation[] {
  if (rect.width <= 0 || rect.height <= 0) return annotations;

  const next: Annotation[] = [];

  for (const ann of annotations) {
    if (ann.kind === 'pin' || ann.kind === 'text') {
      const nx = remapX(ann.x, rect);
      const ny = remapY(ann.y, rect);
      if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
        next.push({ ...ann, x: nx, y: ny });
      }
      continue;
    }

    if (ann.kind === 'arrow') {
      const x1 = remapX(ann.x1, rect);
      const y1 = remapY(ann.y1, rect);
      const x2 = remapX(ann.x2, rect);
      const y2 = remapY(ann.y2, rect);
      const inBounds =
        (x1 >= 0 && x1 <= 1 && y1 >= 0 && y1 <= 1) ||
        (x2 >= 0 && x2 <= 1 && y2 >= 0 && y2 <= 1);
      if (inBounds) {
        next.push({
          ...ann,
          x1: clamp01(x1),
          y1: clamp01(y1),
          x2: clamp01(x2),
          y2: clamp01(y2),
        });
      }
      continue;
    }

    // Rect-based annotations: box, blur, spotlight
    const left = clamp01(remapX(ann.x, rect));
    const top = clamp01(remapY(ann.y, rect));
    const right = clamp01(remapX(ann.x + ann.width, rect));
    const bottom = clamp01(remapY(ann.y + ann.height, rect));
    const width = right - left;
    const height = bottom - top;

    if (width > 0.01 && height > 0.01) {
      next.push({ ...ann, x: left, y: top, width, height });
    }
  }

  return renumberAnnotations(next);
}
