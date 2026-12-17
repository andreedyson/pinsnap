import { describe, expect, it } from 'vitest';
import type { OcrBlock } from '../src/shared/ocrMarkdown';
import { findSecretRanges, findSecretRegions } from '../src/shared/secrets';

const hits = (text: string) =>
  findSecretRanges(text).map((r) => text.slice(r.start, r.end));

// Assembled at runtime so secret scanners do not flag this file.
const join = (...parts: string[]) => parts.join('');

describe('findSecretRanges', () => {
  it.each([
    ['email', 'Contact jane.doe@example.com now', 'jane.doe@example.com'],
    ['stripe', join('key sk_', 'live_94f8a2c7d1b04e29 ok'), join('sk_', 'live_94f8a2c7d1b04e29')],
    ['stripe read with spaces', join('sk ', 'live 94f8a2c7d1b04e29'), join('sk ', 'live 94f8a2c7d1b04e29')],
    ['anthropic', join('sk-', 'ant-api03-AbC123xyz987'), join('sk-', 'ant-api03-AbC123xyz987')],
    ['github', join('gh', 'p_16C7e42F292c6912E7710c838347Ae178B4a'), join('gh', 'p_16C7e42F292c6912E7710c838347Ae178B4a')],
    ['aws', join('AK', 'IAIOSFODNN7EXAMPLE'), join('AK', 'IAIOSFODNN7EXAMPLE')],
    ['url credentials', 'postgres://admin:hunter2@db.local/app', 'postgres://admin:hunter2@db.local/app'],
    ['password', 'password: hunter', 'hunter'],
    ['env secret', 'SESSION_SECRET=abc12345def', 'abc12345def'],
    ['card', 'Card 4242 4242 4242 4242', '4242 4242 4242 4242'],
    ['unknown random token', 'id 9fK2mQ7xLp4Rt8Vw3Zy6Bn1', '9fK2mQ7xLp4Rt8Vw3Zy6Bn1'],
  ])('finds %s', (_name, text, expected) => {
    expect(hits(text)).toEqual([expected]);
  });

  it.each([
    'Active Requests 148,920',
    'Forgot password?',
    'password: string',
    'tokens: 12000',
    'react@18.3.1',
    'git@github.com:acme/app.git',
    '/Users/someone/Developer/Project2026/src/AnnotationCanvas.tsx',
    'pinsnap-20261217-124500.png',
    'RecentCapturesGalleryShelf2026Component',
    '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    'password: ••••••••',
  ])('leaves ordinary text alone: %s', (text) => {
    expect(hits(text)).toEqual([]);
  });
});

describe('findSecretRegions', () => {
  const block = (text: string, x: number, y: number, w = 0.2, h = 0.02): OcrBlock => ({
    text, x, y, w, h,
  });

  it('covers only the secret word, with padding', () => {
    const [r] = findSecretRegions(
      [{
        ...block('Mail a1@b.co', 0.1, 0.5, 0.4),
        words: [
          { s: 0, e: 4, x: 0.1, y: 0.5, w: 0.1, h: 0.02 },
          { s: 5, e: 12, x: 0.25, y: 0.5, w: 0.25, h: 0.02 },
        ],
      }],
      1000, 1000,
    );
    expect(r.x).toBeLessThan(0.25);
    expect(r.x).toBeGreaterThan(0.2);
    expect(r.x + r.width).toBeGreaterThan(0.5);
    expect(r.y).toBeLessThan(0.5);
  });

  it('covers the whole line when a word box is missing', () => {
    const [r] = findSecretRegions([{ ...block('Mail a1@b.co', 0.1, 0.5, 0.4), words: [] }], 1000, 1000);
    expect(r.x).toBeLessThan(0.1);
    expect(r.x + r.width).toBeGreaterThan(0.5);
  });

  it('covers a value beside or below a secret label', () => {
    expect(findSecretRegions([block('API Key', 0.1, 0.1), block('abc-123', 0.4, 0.1)], 1000, 1000)).toHaveLength(1);
    expect(findSecretRegions([block('Password', 0.1, 0.1), block('hunter2', 0.1, 0.14)], 1000, 1000)).toHaveLength(1);
  });

  it('covers every line of a private key', () => {
    const lines = [join('-----BEGIN RSA ', 'PRIVATE KEY-----'), 'MIIEpAIB', 'AAKCAQEA', join('-----END RSA ', 'PRIVATE KEY-----'), 'Done'];
    expect(findSecretRegions(lines.map((t, i) => block(t, 0.1, 0.1 + i * 0.05)), 1000, 1000)).toHaveLength(4);
  });
});
