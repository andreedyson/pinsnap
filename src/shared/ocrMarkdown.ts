export interface OcrWord {
  /** UTF-16 offsets into the block text */
  s: number;
  e: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OcrBlock {
  text: string;
  /** Normalized 0..1 top-down bounding box */
  x: number;
  y: number;
  w: number;
  h: number;
  words?: OcrWord[] | null;
}

interface VisualLine {
  text: string;
  x: number;
  y: number;
  h: number;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function isCodeLike(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return (
    /^(import|export|const|let|var|function|class|interface|type|return|async|await|def|fn|pub|struct|if|for|while)\s/.test(
      trimmed,
    ) ||
    /^(\$ |pnpm |npm |npx |git |curl |cd |mkdir |rm |docker |brew )/.test(trimmed) ||
    /(=>|::|\{\}|\(\);?$|^<\/?[A-Za-z][^>]*>$)/.test(trimmed)
  );
}

function normalizeListPrefix(text: string): { isList: boolean; formatted: string } {
  // Bullet symbols commonly emitted by OCR
  const bulletMatch = text.match(/^[•●▪◦·‣▸►*\-–—]\s+(.+)$/);
  if (bulletMatch) {
    return { isList: true, formatted: `- ${bulletMatch[1].trim()}` };
  }

  // Numbered list: "1. Foo" or "1) Foo"
  const numMatch = text.match(/^(\d+)[.)]\s+(.+)$/);
  if (numMatch) {
    return { isList: true, formatted: `${numMatch[1]}. ${numMatch[2].trim()}` };
  }

  return { isList: false, formatted: text };
}

/**
 * Converts geometric OCR text blocks into clean, structured Markdown:
 * - Groups words/fragments on the same visual row left-to-right
 * - Detects headings (# / ##) from relative font height
 * - Normalizes bullet & numbered lists
 * - Preserves paragraph spacing from vertical gaps
 * - Wraps detected code snippets in fenced code blocks
 */
export function formatOcrBlocksToMarkdown(blocks: OcrBlock[]): string {
  const clean = blocks
    .map((b) => ({ ...b, text: b.text.trim() }))
    .filter((b) => b.text.length > 0);

  if (clean.length === 0) return '';

  // Sort top-to-bottom, then left-to-right
  const sorted = [...clean].sort((a, b) => a.y - b.y || a.x - b.x);

  // 1. Merge blocks that sit on the same horizontal line
  const lines: VisualLine[] = [];
  for (const block of sorted) {
    const last = lines[lines.length - 1];
    const centerY = block.y + block.h / 2;
    if (last) {
      const lastCenterY = last.y + last.h / 2;
      const tolerance = Math.max(last.h, block.h) * 0.55;
      if (Math.abs(centerY - lastCenterY) <= tolerance) {
        // Same visual line — insert in left-to-right order
        if (block.x < last.x) {
          last.text = `${block.text} ${last.text}`;
          last.x = block.x;
        } else {
          last.text = `${last.text} ${block.text}`;
        }
        last.h = Math.max(last.h, block.h);
        continue;
      }
    }
    lines.push({ text: block.text, x: block.x, y: block.y, h: block.h });
  }

  const medianH = median(lines.map((l) => l.h)) || 0.02;

  // 2. Format each line into Markdown with paragraph & code-block grouping
  const output: string[] = [];
  let inCodeBlock = false;
  let prevLine: VisualLine | null = null;
  let prevWasList = false;

  const closeCodeBlock = () => {
    if (inCodeBlock) {
      output.push('```');
      inCodeBlock = false;
    }
  };

  for (const line of lines) {
    const gap = prevLine ? line.y - (prevLine.y + prevLine.h) : 0;
    const isParagraphBreak = prevLine !== null && gap > Math.max(medianH, prevLine.h) * 0.9;

    const codeLine = isCodeLike(line.text);
    if (codeLine) {
      if (!inCodeBlock) {
        if (output.length > 0 && output[output.length - 1] !== '') {
          output.push('');
        }
        output.push('```');
        inCodeBlock = true;
      }
      output.push(line.text);
      prevLine = line;
      prevWasList = false;
      continue;
    }

    if (inCodeBlock) {
      closeCodeBlock();
      output.push('');
    }

    const { isList, formatted } = normalizeListPrefix(line.text);
    const heightRatio = line.h / medianH;
    const looksLikeHeading =
      !isList &&
      formatted.length <= 90 &&
      !/[.?!,:;]$/.test(formatted) &&
      heightRatio >= 1.32;

    if (looksLikeHeading) {
      if (output.length > 0 && output[output.length - 1] !== '') {
        output.push('');
      }
      const prefix = heightRatio >= 1.68 ? '# ' : '## ';
      output.push(`${prefix}${formatted}`);
      output.push('');
      prevLine = line;
      prevWasList = false;
      continue;
    }

    if (isList) {
      if (!prevWasList && output.length > 0 && output[output.length - 1] !== '') {
        output.push('');
      }
      output.push(formatted);
      prevLine = line;
      prevWasList = true;
      continue;
    }

    if ((isParagraphBreak || prevWasList) && output.length > 0 && output[output.length - 1] !== '') {
      output.push('');
    }

    output.push(formatted);
    prevLine = line;
    prevWasList = false;
  }

  closeCodeBlock();

  return output
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Fallback Markdown cleaner for plain-text OCR output (e.g. Windows OCR).
 */
export function formatPlainOcrToMarkdown(rawText: string): string {
  const rawLines = rawText.split(/\r?\n/);
  const output: string[] = [];
  let inCode = false;

  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (inCode) {
        output.push('```');
        inCode = false;
      }
      if (output.length > 0 && output[output.length - 1] !== '') {
        output.push('');
      }
      continue;
    }

    if (isCodeLike(trimmed)) {
      if (!inCode) {
        if (output.length > 0 && output[output.length - 1] !== '') output.push('');
        output.push('```');
        inCode = true;
      }
      output.push(trimmed);
      continue;
    }

    if (inCode) {
      output.push('```');
      output.push('');
      inCode = false;
    }

    output.push(normalizeListPrefix(trimmed).formatted);
  }

  if (inCode) output.push('```');

  return output
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
