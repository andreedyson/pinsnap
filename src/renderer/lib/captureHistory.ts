import type { Annotation, HistorySave, ImageDocument } from '@shared/types';
import { renderAnnotatedPng } from './exportCanvas';
import { burnRedactions, loadImage } from './imageTransforms';

async function renderThumbnail(doc: ImageDocument, annotations: Annotation[]): Promise<string> {
  const img = await loadImage(await renderAnnotatedPng(doc, annotations));
  const scale = Math.min(1, 480 / img.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

/**
 * Prepares a capture for storage. Redactions are painted into the pixels and dropped from the
 * annotations, so the stored entry holds no trace of what they covered.
 */
export async function buildHistorySave(
  doc: ImageDocument,
  annotations: Annotation[],
  instruction: string,
): Promise<HistorySave> {
  const burned = await burnRedactions(doc, annotations);
  const rest = annotations.filter((a) => a.kind !== 'blur');
  return {
    image: burned.dataUrl,
    thumbnail: await renderThumbnail(burned, rest),
    meta: { title: doc.sourceLabel ?? 'Screenshot', annotations: rest, instruction },
  };
}
