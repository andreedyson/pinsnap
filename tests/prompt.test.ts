import { describe, expect, it } from 'vitest';
import { addBox, addPin } from '../src/shared/pins';
import { buildStructuredPrompt, getRegionLabel } from '../src/shared/prompt';
import type { Annotation } from '../src/shared/types';

describe('getRegionLabel', () => {
  it('maps 3x3 normalized coordinates to exact region labels', () => {
    expect(getRegionLabel(0.1, 0.1)).toBe('top-left');
    expect(getRegionLabel(0.5, 0.1)).toBe('top-center');
    expect(getRegionLabel(0.9, 0.1)).toBe('top-right');
    expect(getRegionLabel(0.1, 0.5)).toBe('middle-left');
    expect(getRegionLabel(0.5, 0.5)).toBe('center');
    expect(getRegionLabel(0.9, 0.5)).toBe('middle-right');
    expect(getRegionLabel(0.1, 0.9)).toBe('bottom-left');
    expect(getRegionLabel(0.5, 0.9)).toBe('bottom-center');
    expect(getRegionLabel(0.9, 0.9)).toBe('bottom-right');
  });
});

describe('buildStructuredPrompt', () => {
  const sampleAnnotations = (): Annotation[] => {
    let list: Annotation[] = [];
    list = addPin(list, {
      x: 0.85,
      y: 0.12,
      color: '#F43F5E',
      note: 'Make CTA button padding slightly wider',
    }).annotations;
    list = addPin(list, {
      x: 0.15,
      y: 0.82,
      color: '#6366F1',
      note: 'Rapiin alignment email di sidebar kiri',
    }).annotations;
    return list;
  };

  it('generates Agent Prompt format with image path, context, and numbered pins', () => {
    const out = buildStructuredPrompt({
      annotations: sampleAnnotations(),
      format: 'agent',
      instruction: 'Polish spacing and visual hierarchy on this page',
      imagePath: '/Users/andre/Pictures/PinSnap/pinsnap-20261217-120000.png',
    });

    expect(out).toContain('## UI Review & Requested Changes');
    expect(out).toContain('`/Users/andre/Pictures/PinSnap/pinsnap-20261217-120000.png`');
    expect(out).toContain('**Context:** Polish spacing and visual hierarchy on this page');
    expect(out).toContain('1. **[Pin #1 — top-right]** Make CTA button padding slightly wider');
    expect(out).toContain('2. **[Pin #2 — bottom-left]** Rapiin alignment email di sidebar kiri');
  });

  it('generates Bullet List format cleanly', () => {
    const out = buildStructuredPrompt({
      annotations: sampleAnnotations(),
      format: 'bullets',
      instruction: 'Quick UI tweaks',
    });

    expect(out).toContain('Quick UI tweaks');
    expect(out).toContain('- **[Pin #1]** (top-right): Make CTA button padding slightly wider');
    expect(out).toContain('- **[Pin #2]** (bottom-left): Rapiin alignment email di sidebar kiri');
  });

  it('generates Compact single-line pin summary format', () => {
    const out = buildStructuredPrompt({
      annotations: sampleAnnotations(),
      format: 'compact',
      imagePath: '/tmp/pinsnap.png',
    });

    expect(out).toContain('Screenshot: /tmp/pinsnap.png');
    expect(out).toContain(
      '[Pin #1 (top-right)] Make CTA button padding slightly wider | [Pin #2 (bottom-left)] Rapiin alignment email di sidebar kiri',
    );
  });

  it('includes numbered highlight boxes in prompt output', () => {
    let list: Annotation[] = [];
    const { annotations, box } = addBox(list, {
      x: 0.4,
      y: 0.4,
      width: 0.2,
      height: 0.2,
      color: '#F59E0B',
      withPin: true,
    });
    list = annotations.map((a) =>
      a.id === box.id && a.kind === 'box' ? { ...a, note: 'Reduce card shadow intensity' } : a,
    );

    const out = buildStructuredPrompt({ annotations: list, format: 'agent' });
    expect(out).toContain('1. **[Pin #1 — center]** Reduce card shadow intensity');
  });
});
