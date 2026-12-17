import { describe, expect, it } from 'vitest';
import { dragRect, MIN_REGION_SIZE } from '../src/shared/rects';

const rect = { x: 0.2, y: 0.2, width: 0.4, height: 0.4 };

describe('dragRect', () => {
  it('resizes from a corner while the opposite corner stays put', () => {
    const r = dragRect(rect, 'nw', -0.1, 0.1);
    expect(r.x).toBeCloseTo(0.1);
    expect(r.y).toBeCloseTo(0.3);
    expect(r.x + r.width).toBeCloseTo(0.6);
    expect(r.y + r.height).toBeCloseTo(0.6);
  });

  it('changes only one axis from an edge', () => {
    const r = dragRect(rect, 'e', 0.1, 0.3);
    expect(r.width).toBeCloseTo(0.5);
    expect(r.height).toBeCloseTo(0.4);
  });

  it('stops at the minimum size instead of flipping', () => {
    const r = dragRect(rect, 'w', 0.9, 0);
    expect(r.width).toBeCloseTo(MIN_REGION_SIZE);
    expect(r.x + r.width).toBeCloseTo(0.6);
  });

  it('keeps resizes and moves inside the image', () => {
    const resized = dragRect(rect, 'se', 2, 2);
    expect(resized.x + resized.width).toBeCloseTo(1);
    expect(resized.y + resized.height).toBeCloseTo(1);
    const moved = dragRect(rect, 'move', 2, -2);
    expect(moved.x).toBeCloseTo(0.6);
    expect(moved.y).toBe(0);
    expect(moved.width).toBe(0.4);
  });
});
