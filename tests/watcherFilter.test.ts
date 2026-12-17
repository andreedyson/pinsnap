import { describe, expect, it } from 'vitest';
import { isWatchableScreenshot } from '../src/shared/watcherFilter';

describe('isWatchableScreenshot', () => {
  it('accepts valid OS screenshot image files', () => {
    expect(isWatchableScreenshot('/Users/andre/Desktop/Screenshot 2026-12-17 at 12.00.00.png')).toBe(
      true,
    );
    expect(isWatchableScreenshot('C:\\Users\\Andre\\Pictures\\Screenshots\\Screenshot (12).png')).toBe(
      true,
    );
    expect(isWatchableScreenshot('/Users/andre/Desktop/capture.jpg')).toBe(true);
    expect(isWatchableScreenshot('/Users/andre/Desktop/capture.webp')).toBe(true);
  });

  it('ignores non-image files and OS metadata', () => {
    expect(isWatchableScreenshot('/Users/andre/Desktop/.DS_Store')).toBe(false);
    expect(isWatchableScreenshot('/Users/andre/Desktop/notes.txt')).toBe(false);
    expect(isWatchableScreenshot('/Users/andre/Desktop/recording.mov')).toBe(false);
    expect(isWatchableScreenshot('/Users/andre/Desktop/Thumbs.db')).toBe(false);
  });

  it('ignores hidden/temp partial screenshot files', () => {
    expect(isWatchableScreenshot('/Users/andre/Desktop/.Screenshot 2026-12-17.png')).toBe(false);
    expect(isWatchableScreenshot('/Users/andre/Desktop/Screenshot.png.tmp')).toBe(false);
    expect(isWatchableScreenshot('/Users/andre/Desktop/~temp.png')).toBe(false);
    expect(isWatchableScreenshot('/Users/andre/Desktop/download.png.crdownload')).toBe(false);
  });

  it('strictly ignores PinSnap own exported files and save folder to avoid loops', () => {
    expect(
      isWatchableScreenshot('/Users/andre/Desktop/pinsnap-20261217-120500.png'),
    ).toBe(false);
    expect(
      isWatchableScreenshot('/Users/andre/Desktop/PinSnap-20261217-120500.PNG'),
    ).toBe(false);
    expect(
      isWatchableScreenshot(
        '/Users/andre/Pictures/PinSnap/custom-export.png',
        '/Users/andre/Pictures/PinSnap',
      ),
    ).toBe(false);
    expect(
      isWatchableScreenshot(
        'C:\\Users\\Andre\\Pictures\\PinSnap\\export.png',
        'C:\\Users\\Andre\\Pictures\\PinSnap',
      ),
    ).toBe(false);
  });
});
