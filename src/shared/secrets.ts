import type { CropRect } from './crop';
import type { OcrBlock } from './ocrMarkdown';

export interface TextRange {
  start: number;
  end: number;
}

// OCR often reads "_" as a space or drops it, so separators are matched loosely.
// A key that OCR split in two is followed across the gap when the next chunk has digits.
const TAIL = String.raw`[\w\-]{6,}(?: [\w\-]*\d[\w\-]{3,})*`;

const PATTERNS: RegExp[] = [
  // Email addresses (git@host remotes are public, so they are left alone)
  /(?<![\w.+-])(?!git@)[\w.+-]+ ?@ ?[\w-]+(?:[.,][\w-]+)*[.,][A-Za-z]{2,}/g,
  // Stripe, OpenAI, Anthropic
  new RegExp(String.raw`\b(?:sk|pk|rk)[_\- ]?(?:live|test|proj|ant|svcacct|or)[_\- ]${TAIL}`, 'gi'),
  /\bsk-[\w-]{16,}/g,
  // GitHub, GitLab, npm, Hugging Face, Slack, webhooks
  new RegExp(String.raw`\bgh[pousr][_ .\-]${TAIL}`, 'g'),
  new RegExp(String.raw`\bgithub[_ ]pat[_ ]${TAIL}`, 'g'),
  new RegExp(String.raw`\b(?:glpat|npm|hf|whsec|xox[abeoprs]|xapp)[_\-](?=[\w\- ]*\d)${TAIL}`, 'g'),
  // AWS, Google, SendGrid
  /\b(?:AKIA|ASIA)[A-Z0-9 ]{12,20}/g,
  /\bAIza[\w\- ]{20,}/g,
  /\bSG\.[\w-]{10,}\.[\w-]{10,}/g,
  // JWTs and bearer tokens
  /\beyJ[\w-]{8,}(?:\.[\w-]*)*/g,
  /\bBearer\s+[\w\-.=+/]{12,}/gi,
  // Credentials inside URLs
  /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]*:[^\s@]+@\S*/gi,
];

const PASSWORD_ASSIGNMENT =
  /\b(?:password|passwd|pwd|passphrase|kata sandi|sandi)["']?\s*[:=]\s*["']?([^\s"',;]{4,})/gi;
const SECRET_ASSIGNMENT =
  /(?:secret|token|api[\s_-]?key|access[\s_-]?key|private[\s_-]?key|signing[\s_-]?key|credential)\w*["']?\s*[:=]\s*["']?([^\s"',;]{8,})/gi;
const CODE_VALUE =
  /^(?:string|number|boolean|required|optional|null|undefined|none|true|false|(?:process|import|os|env|config)\..*|.*\(.*)$/i;

const SECRET_LABEL =
  /^(?:your |current |new )?(?:password|passphrase|kata sandi|pin|otp|(?:api|secret|access|private|signing|secret access|secret api|access key)[\s_-]?(?:key|token|id)|client secret|webhook secret|secret|token|recovery codes?)\s*:?\s*\*?$/i;

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function passesLuhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

/**
 * Random strings switch between upper case, lower case and digits far more often than
 * identifiers, slugs or file names do, so that rate separates keys from ordinary text.
 */
function looksRandom(token: string, minLength: number): boolean {
  if (UUID.test(token)) return false;
  const chars = token.replace(/[^A-Za-z0-9]/g, '');
  if (chars.length < minLength) return false;
  if ((chars.match(/\d/g) ?? []).length < 2 || (chars.match(/[A-Za-z]/g) ?? []).length < 2) {
    return false;
  }
  const kind = (c: string) => (/\d/.test(c) ? 0 : c === c.toLowerCase() ? 1 : 2);
  let switches = 0;
  for (let i = 1; i < chars.length; i += 1) {
    if (kind(chars[i]) !== kind(chars[i - 1])) switches += 1;
  }
  return switches / chars.length >= 0.3;
}

function isMasked(value: string): boolean {
  return /^[•*·.●xX]+$/.test(value);
}

/** Finds the parts of one line of text that look like credentials or personal identifiers. */
export function findSecretRanges(text: string): TextRange[] {
  const found: TextRange[] = [];
  const add = (start: number, end: number) => found.push({ start, end });

  for (const pattern of PATTERNS) {
    for (const m of text.matchAll(pattern)) add(m.index, m.index + m[0].length);
  }

  for (const m of text.matchAll(PASSWORD_ASSIGNMENT)) {
    if (CODE_VALUE.test(m[1]) || isMasked(m[1])) continue;
    add(m.index + m[0].length - m[1].length, m.index + m[0].length);
  }
  for (const m of text.matchAll(SECRET_ASSIGNMENT)) {
    const value = m[1];
    if (CODE_VALUE.test(value) || isMasked(value)) continue;
    if (!(/\d/.test(value) && /[A-Za-z]/.test(value)) && value.length < 16) continue;
    add(m.index + m[0].length - value.length, m.index + m[0].length);
  }

  for (const m of text.matchAll(/(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g)) {
    if (passesLuhn(m[0].replace(/\D/g, ''))) add(m.index, m.index + m[0].length);
  }

  for (const m of text.matchAll(/[A-Za-z0-9_\-+/=]{20,}/g)) {
    const segments = m[0].split('/');
    if (segments.some((s) => looksRandom(s, segments.length > 1 ? 16 : 20))) {
      add(m.index, m.index + m[0].length);
    }
  }

  found.sort((a, b) => a.start - b.start);
  const merged: TextRange[] = [];
  for (const r of found) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return merged;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function boxForRange(block: OcrBlock, range: TextRange): Box {
  const words = (block.words ?? []).filter((w) => w.s < range.end && w.e > range.start);
  // A missing word box would leave part of the secret visible, so cover the whole line instead.
  const covered = words.reduce((n, w) => n + w.e - w.s, 0);
  const needed = block.text.slice(range.start, range.end).replace(/\s/g, '').length;
  if (words.length === 0 || covered < needed) return block;

  const x = Math.min(...words.map((w) => w.x));
  const y = Math.min(block.y, ...words.map((w) => w.y));
  const right = Math.max(...words.map((w) => w.x + w.w));
  const bottom = Math.max(block.y + block.h, ...words.map((w) => w.y + w.h));
  return { x, y, w: right - x, h: bottom - y };
}

function looksLikeValue(text: string): boolean {
  const value = text.trim();
  return value.length >= 4 && !/\s/.test(value) && !isMasked(value) && /[\d\W_]/.test(value);
}

/** The value of a form field whose label sits to its left or just above it. */
function findLabelledValue(label: OcrBlock, blocks: OcrBlock[]): OcrBlock | undefined {
  const candidates = blocks.filter((b) => b !== label && looksLikeValue(b.text));
  const centerY = label.y + label.h / 2;
  const right = candidates
    .filter((b) => b.x >= label.x + label.w && b.y <= centerY && b.y + b.h >= centerY)
    .sort((a, b) => a.x - b.x)[0];
  if (right) return right;
  return candidates
    .filter((b) => {
      const gap = b.y - (label.y + label.h);
      return gap >= 0 && gap <= label.h * 3 && b.x < label.x + label.w && b.x + b.w > label.x;
    })
    .sort((a, b) => a.y - b.y)[0];
}

/** Returns padded, normalized regions that cover every likely secret in an OCR result. */
export function findSecretRegions(
  blocks: OcrBlock[],
  imageWidth: number,
  imageHeight: number,
): CropRect[] {
  const boxes: Box[] = [];
  const sorted = [...blocks].sort((a, b) => a.y - b.y || a.x - b.x);
  let insidePrivateKey = false;

  for (const block of sorted) {
    if (/BEGIN[A-Z ]*PRIVATE KEY/.test(block.text)) insidePrivateKey = true;
    if (insidePrivateKey) {
      boxes.push(block);
      if (/END[A-Z ]*PRIVATE KEY/.test(block.text)) insidePrivateKey = false;
      continue;
    }
    for (const range of findSecretRanges(block.text)) boxes.push(boxForRange(block, range));
    if (SECRET_LABEL.test(block.text.trim())) {
      const value = findLabelledValue(block, sorted);
      if (value) boxes.push(value);
    }
  }

  const regions: CropRect[] = [];
  for (const b of boxes) {
    // OCR boxes are tight; anti-aliased glyph edges fall just outside them.
    const padPx = Math.max(3, b.h * imageHeight * 0.25);
    const x = Math.max(0, b.x - padPx / imageWidth);
    const y = Math.max(0, b.y - padPx / imageHeight);
    const region = {
      x,
      y,
      width: Math.min(1, b.x + b.w + padPx / imageWidth) - x,
      height: Math.min(1, b.y + b.h + padPx / imageHeight) - y,
    };
    const duplicate = regions.some(
      (r) =>
        r.x <= region.x &&
        r.y <= region.y &&
        r.x + r.width >= region.x + region.width &&
        r.y + r.height >= region.y + region.height,
    );
    if (!duplicate) regions.push(region);
  }
  return regions;
}
