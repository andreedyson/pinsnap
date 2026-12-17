import { getNumberedItems } from './pins';
import type { Annotation, PromptFormat } from './types';

export type RegionLabel =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

/**
 * Maps normalized 0..1 (x, y) coordinates to a human- and VLM-friendly 3x3 region label.
 */
export function getRegionLabel(x: number, y: number): RegionLabel {
  const col = x < 1 / 3 ? 'left' : x > 2 / 3 ? 'right' : 'center';
  const row = y < 1 / 3 ? 'top' : y > 2 / 3 ? 'bottom' : 'middle';

  if (row === 'middle' && col === 'center') {
    return 'center';
  }
  return `${row}-${col}` as RegionLabel;
}

export interface BuildPromptOptions {
  annotations: Annotation[];
  format: PromptFormat;
  instruction?: string;
  imagePath?: string;
}

export const IMAGE_PATH_PLACEHOLDER = '{{PINSNAP_IMAGE_PATH}}';

export function buildStructuredPrompt(options: BuildPromptOptions): string {
  const { annotations, format, instruction, imagePath } = options;
  const trimmedInstruction = instruction?.trim() ?? '';
  const items = getNumberedItems(annotations);

  if (format === 'compact') {
    const parts: string[] = [];
    if (imagePath) parts.push(`Screenshot: ${imagePath}`);
    if (trimmedInstruction) parts.push(trimmedInstruction);
    if (items.length > 0) {
      const notes = items.map((item) => {
        const region = getRegionLabel(item.x, item.y);
        const text = item.note.trim() || '(no note)';
        return `[Pin #${item.number} (${region})] ${text}`;
      });
      parts.push(notes.join(' | '));
    }
    return parts.join('\n').trim();
  }

  if (format === 'bullets') {
    const lines: string[] = [];
    if (trimmedInstruction) {
      lines.push(trimmedInstruction);
      lines.push('');
    }
    if (imagePath) {
      lines.push(`Screenshot: \`${imagePath}\``);
      lines.push('');
    }
    if (items.length === 0) {
      lines.push('- (No numbered pins added yet)');
    } else {
      for (const item of items) {
        const region = getRegionLabel(item.x, item.y);
        const text = item.note.trim() || '(Add note for this pin)';
        lines.push(`- **[Pin #${item.number}]** (${region}): ${text}`);
      }
    }
    return lines.join('\n').trim();
  }

  // Default: 'agent' format — structured for coding agents & multimodal LLMs
  const lines: string[] = [];
  lines.push('## UI Review & Requested Changes');
  if (imagePath) {
    lines.push(`Annotated screenshot: \`${imagePath}\``);
  }
  if (trimmedInstruction) {
    lines.push('');
    lines.push(`**Context:** ${trimmedInstruction}`);
  }
  lines.push('');

  if (items.length === 0) {
    lines.push('Please inspect the attached screenshot and address the context above.');
  } else {
    lines.push('Please address each numbered pin marked on the screenshot:');
    for (const item of items) {
      const region = getRegionLabel(item.x, item.y);
      const text = item.note.trim() || '(Inspect this element)';
      lines.push(`${item.number}. **[Pin #${item.number} — ${region}]** ${text}`);
    }
  }

  return lines.join('\n').trim();
}
