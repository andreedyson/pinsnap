import { describe, expect, it } from 'vitest';
import {
  addArrow,
  addBlur,
  addBox,
  addPin,
  addSpotlight,
  addTextLabel,
  deleteAnnotation,
  getNumberedItems,
  movePin,
  movePointAnnotation,
  updateAnnotationNote,
  updateTextLabel,
} from '../src/shared/pins';
import type { Annotation } from '../src/shared/types';

describe('pin & annotation management', () => {
  it('assigns sequential numbers 1..N when adding pins', () => {
    let list: Annotation[] = [];
    list = addPin(list, { x: 0.1, y: 0.2, color: '#F43F5E', id: 'p1' }).annotations;
    list = addPin(list, { x: 0.5, y: 0.5, color: '#6366F1', id: 'p2' }).annotations;
    list = addPin(list, { x: 0.8, y: 0.9, color: '#10B981', id: 'p3' }).annotations;

    const numbered = getNumberedItems(list);
    expect(numbered.map((p) => [p.id, p.number])).toEqual([
      ['p1', 1],
      ['p2', 2],
      ['p3', 3],
    ]);
  });

  it('auto-renumbers remaining pins cleanly from 1..N when deleting a middle pin', () => {
    let list: Annotation[] = [];
    list = addPin(list, { x: 0.1, y: 0.1, color: '#F43F5E', id: 'p1', note: 'First' }).annotations;
    list = addBlur(list, { x: 0.2, y: 0.2, width: 0.1, height: 0.1, id: 'blur1' }).annotations;
    list = addPin(list, { x: 0.5, y: 0.5, color: '#6366F1', id: 'p2', note: 'Second' }).annotations;
    list = addArrow(list, { x1: 0.1, y1: 0.1, x2: 0.3, y2: 0.3, color: '#F59E0B', id: 'arr1' })
      .annotations;
    list = addBox(list, {
      x: 0.6,
      y: 0.6,
      width: 0.2,
      height: 0.2,
      color: '#10B981',
      withPin: true,
      id: 'b3',
    }).annotations;

    // Delete middle pin p2
    list = deleteAnnotation(list, 'p2');

    const numbered = getNumberedItems(list);
    expect(numbered.map((p) => [p.id, p.number])).toEqual([
      ['p1', 1],
      ['b3', 2],
    ]);
    // Non-numbered shapes remain intact
    expect(list.some((a) => a.id === 'blur1')).toBe(true);
    expect(list.some((a) => a.id === 'arr1')).toBe(true);
  });

  it('clamps pin coordinates to [0, 1] on add and move', () => {
    let list: Annotation[] = [];
    list = addPin(list, { x: -0.5, y: 1.8, color: '#F43F5E', id: 'p1' }).annotations;
    expect(list[0].kind === 'pin' && list[0].x).toBe(0);
    expect(list[0].kind === 'pin' && list[0].y).toBe(1);

    list = movePin(list, 'p1', 0.42, 0.73);
    expect(list[0].kind === 'pin' && list[0].x).toBe(0.42);
    expect(list[0].kind === 'pin' && list[0].y).toBe(0.73);
  });

  it('updates notes cleanly without mutating original array', () => {
    const initial = addPin([], { x: 0.2, y: 0.3, color: '#F43F5E', id: 'p1' }).annotations;
    const updated = updateAnnotationNote(initial, 'p1', 'Fix button contrast');

    expect(initial[0].kind === 'pin' && initial[0].note).toBe('');
    expect(updated[0].kind === 'pin' && updated[0].note).toBe('Fix button contrast');
  });

  it('adds spotlight regions without affecting pin numbering', () => {
    let list: Annotation[] = [];
    list = addPin(list, { x: 0.2, y: 0.2, color: '#F43F5E', id: 'p1' }).annotations;
    list = addSpotlight(list, { x: 0.1, y: 0.1, width: 0.4, height: 0.3, id: 'sp1' }).annotations;
    list = addPin(list, { x: 0.7, y: 0.7, color: '#6366F1', id: 'p2' }).annotations;

    expect(list.some((a) => a.id === 'sp1' && a.kind === 'spotlight')).toBe(true);
    expect(getNumberedItems(list).map((p) => [p.id, p.number])).toEqual([
      ['p1', 1],
      ['p2', 2],
    ]);
  });

  it('adds, updates, and moves text labels without affecting pin numbering', () => {
    let list: Annotation[] = [];
    list = addPin(list, { x: 0.2, y: 0.2, color: '#F43F5E', id: 'p1' }).annotations;
    list = addTextLabel(list, { x: 0.4, y: 0.5, color: '#6366F1', id: 't1' }).annotations;
    list = updateTextLabel(list, 't1', 'Check padding');
    list = movePointAnnotation(list, 't1', 0.6, 0.7);

    const lbl = list.find((a) => a.id === 't1');
    expect(lbl?.kind === 'text' && lbl.text).toBe('Check padding');
    expect(lbl?.kind === 'text' && lbl.x).toBe(0.6);
    expect(getNumberedItems(list).map((p) => p.number)).toEqual([1]);
  });
});
