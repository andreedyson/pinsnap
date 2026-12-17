import { describe, expect, it } from 'vitest';
import {
  formatOcrBlocksToMarkdown,
  formatPlainOcrToMarkdown,
  type OcrBlock,
} from '../src/shared/ocrMarkdown';

describe('formatOcrBlocksToMarkdown', () => {
  it('detects headings by relative height, normalizes bullet/numbered lists, and inserts paragraph breaks', () => {
    const blocks: OcrBlock[] = [
      { text: 'PinSnap Release Notes', x: 0.1, y: 0.05, w: 0.5, h: 0.042 }, // ~2.1x -> # Heading
      { text: 'What is new', x: 0.1, y: 0.14, w: 0.3, h: 0.029 }, // ~1.45x -> ## Subheading
      { text: 'Fast native OCR with Markdown output.', x: 0.1, y: 0.21, w: 0.6, h: 0.02 },
      { text: '• Copy structured text cleanly', x: 0.1, y: 0.27, w: 0.5, h: 0.02 },
      { text: '• Preserve headings and lists', x: 0.1, y: 0.30, w: 0.5, h: 0.02 },
      { text: '1) Install the app', x: 0.1, y: 0.36, w: 0.4, h: 0.02 },
      { text: '2) Press Cmd+Shift+6', x: 0.1, y: 0.39, w: 0.4, h: 0.02 },
    ];

    const md = formatOcrBlocksToMarkdown(blocks);
    expect(md).toContain('# PinSnap Release Notes');
    expect(md).toContain('## What is new');
    expect(md).toContain('- Copy structured text cleanly');
    expect(md).toContain('- Preserve headings and lists');
    expect(md).toContain('1. Install the app');
    expect(md).toContain('2. Press Cmd+Shift+6');
  });

  it('merges text fragments on the same horizontal line in left-to-right order', () => {
    const blocks: OcrBlock[] = [
      { text: 'world', x: 0.4, y: 0.2, w: 0.15, h: 0.02 },
      { text: 'Hello', x: 0.1, y: 0.202, w: 0.15, h: 0.02 },
    ];
    expect(formatOcrBlocksToMarkdown(blocks)).toBe('Hello world');
  });

  it('wraps code-like lines in fenced code blocks', () => {
    const blocks: OcrBlock[] = [
      { text: 'Run this command:', x: 0.1, y: 0.1, w: 0.3, h: 0.02 },
      { text: 'pnpm install', x: 0.1, y: 0.15, w: 0.3, h: 0.02 },
      { text: 'pnpm test', x: 0.1, y: 0.18, w: 0.3, h: 0.02 },
    ];
    const md = formatOcrBlocksToMarkdown(blocks);
    expect(md).toContain('```\npnpm install\npnpm test\n```');
  });

  it('cleans plain-text OCR output into Markdown', () => {
    const md = formatPlainOcrToMarkdown('• First item\n• Second item\n\nconst x = 1;');
    expect(md).toBe('- First item\n- Second item\n\n```\nconst x = 1;\n```');
  });
});
