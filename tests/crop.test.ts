import { describe, expect, it } from 'vitest';
import { remapAnnotationsForCrop } from '../src/shared/crop';
import { addBox, addPin, getNumberedItems } from '../src/shared/pins';
import type { Annotation } from '../src/shared/types';

describe('remapAnnotationsForCrop', () => {
  it('remaps inside pins to new normalized coordinates, drops outside pins, and renumbers 1..N', () => {
    let list: Annotation[] = [];
    // Outside crop (will be dropped)
    list = addPin(list, { x: 0.1, y: 0.1, color: '#F43F5E', id: 'outside' }).annotations;
    // Center of crop [0.25..0.75, 0.25..0.75] -> becomes (0.5, 0.5)
    list = addPin(list, { x: 0.5, y: 0.5, color: '#6366F1', id: 'inside' }).annotations;

    const remapped = remapAnnotationsForCrop(list, {
      x: 0.25,
      y: 0.25,
      width: 0.5,
      height: 0.5,
    });

    const numbered = getNumberedItems(remapped);
    expect(numbered).toHaveLength(1);
    expect(numbered[0].id).toBe('inside');
    expect(numbered[0].number).toBe(1);
    expect(numbered[0].x).toBeCloseTo(0.5);
    expect(numbered[0].y).toBeCloseTo(0.5);
  });

  it('clips partially overlapping boxes cleanly to [0, 1]', () => {
    const list = addBox([], {
      x: 0.0,
      y: 0.0,
      width: 0.5,
      height: 0.5,
      color: '#10B981',
      id: 'b1',
    }).annotations;

    const remapped = remapAnnotationsForCrop(list, {
      x: 0.25,
      y: 0.25,
      width: 0.5,
      height: 0.5,
    });

    expect(remapped).toHaveLength(1);
    expect(remapped[0].kind).toBe('box');
    if (remapped[0].kind === 'box') {
      expect(remapped[0].x).toBeCloseTo(0);
      expect(remapped[0].y).toBeCloseTo(0);
      expect(remapped[0].width).toBeCloseTo(0.5);
      expect(remapped[0].height).toBeCloseTo(0.5);
    }
  });
});
