import { describe, expect, it } from 'vitest';
import { formatBytes, selectExportsToPrune } from '../src/shared/retention';

describe('selectExportsToPrune', () => {
  it('returns oldest pinsnap-*.png files exceeding maxKeep and ignores user-named files', () => {
    const files = [
      { name: 'pinsnap-20261217-120001.png', mtimeMs: 1000 },
      { name: 'pinsnap-20261217-120002.png', mtimeMs: 2000 },
      { name: 'pinsnap-20261217-120003.png', mtimeMs: 3000 },
      { name: 'pinsnap-20261217-120004.png', mtimeMs: 4000 },
      { name: 'important-manual-save.png', mtimeMs: 500 },
    ];

    expect(selectExportsToPrune(files, 2)).toEqual([
      'pinsnap-20261217-120002.png',
      'pinsnap-20261217-120001.png',
    ]);
  });

  it('keeps everything when maxKeep is 0 (unlimited) or count <= maxKeep', () => {
    const files = [
      { name: 'pinsnap-20261217-120001.png', mtimeMs: 1000 },
      { name: 'pinsnap-20261217-120002.png', mtimeMs: 2000 },
    ];
    expect(selectExportsToPrune(files, 0)).toEqual([]);
    expect(selectExportsToPrune(files, 30)).toEqual([]);
  });

  it('formats byte sizes cleanly', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(15360)).toBe('15.0 KB');
    expect(formatBytes(3_145_728)).toBe('3.0 MB');
  });
});
