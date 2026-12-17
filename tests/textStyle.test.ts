import { describe, expect, it } from 'vitest';
import { getExportScale, getTextFontSize, getTextPaint } from '../src/shared/textStyle';

describe('text style', () => {
  it('orders sizes and keeps small captures readable', () => {
    const [s, m, l] = (['s', 'm', 'l'] as const).map((size) => getTextFontSize(1440, 900, size));
    expect(s).toBeLessThan(m);
    expect(m).toBeLessThan(l);
    expect(getTextFontSize(200, 60, 's')).toBe(16);
  });

  it('never shrinks large screenshots on export', () => {
    expect(getExportScale(4000, 2000)).toBe(1);
    expect(getExportScale(400, 300)).toBe(2);
  });

  it('gives labels without a background an outline', () => {
    expect(getTextPaint('#F43F5E', 'plain')).toMatchObject({ fill: null, halo: '#FFFFFF' });
    expect(getTextPaint('#F43F5E')).toMatchObject({ fill: '#F43F5E', text: '#FFFFFF' });
  });
});
