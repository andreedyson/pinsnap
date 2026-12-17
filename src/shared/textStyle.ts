import type { AccentColor, TextLook, TextSize } from './types';

/** Longest edge of an exported image, unless the screenshot itself is larger. */
const MAX_EXPORT_EDGE = 2400;

export function getExportScale(width: number, height: number): number {
  return Math.max(1, Math.min(2, MAX_EXPORT_EDGE / Math.max(width, height, 1)));
}

/** Share of the image's short side, with a floor so labels stay readable on tiny captures. */
const FONT: Record<TextSize, { ratio: number; min: number }> = {
  s: { ratio: 0.024, min: 16 },
  m: { ratio: 0.034, min: 22 },
  l: { ratio: 0.052, min: 32 },
};

/** Label font size in exported pixels. The editor scales the same number down to fit the screen. */
export function getTextFontSize(width: number, height: number, size: TextSize = 'm'): number {
  const { ratio, min } = FONT[size];
  return Math.max(min, Math.min(width, height) * getExportScale(width, height) * ratio);
}

/** Label measurements, in multiples of the font size. */
export const TEXT_LAYOUT = { padX: 0.65, padY: 0.4, radius: 0.5, border: 0.13 };

export interface TextPaint {
  text: string;
  fill: string | null;
  border: string | null;
  /** Outline behind the letters, for labels without a background */
  halo: string | null;
}

export function getTextPaint(color: AccentColor, look: TextLook = 'filled'): TextPaint {
  if (look === 'light') return { text: color, fill: '#FFFFFF', border: color, halo: null };
  if (look === 'plain') return { text: color, fill: null, border: null, halo: '#FFFFFF' };
  return { text: '#FFFFFF', fill: color, border: '#FFFFFF', halo: null };
}
