import type { CropRect } from '@shared/crop';
import type { ImageDocument } from '@shared/types';

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export async function cropImageDocument(
  doc: ImageDocument,
  rect: CropRect,
): Promise<ImageDocument> {
  const img = await loadImage(doc.dataUrl);
  const srcW = img.naturalWidth || doc.width;
  const srcH = img.naturalHeight || doc.height;

  const sx = Math.max(0, Math.round(rect.x * srcW));
  const sy = Math.max(0, Math.round(rect.y * srcH));
  const sw = Math.max(16, Math.min(srcW - sx, Math.round(rect.width * srcW)));
  const sh = Math.max(16, Math.min(srcH - sy, Math.round(rect.height * srcH)));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: sw,
    height: sh,
    sourceLabel: doc.sourceLabel ? `${doc.sourceLabel} (Cropped)` : 'Cropped Screenshot',
  };
}

/**
 * Composites two screenshots side-by-side (Reference | Current) with subtle header pills
 * and a crisp 1px divider so users can drop pins comparing before/after or Figma vs. app.
 */
export async function composeSideBySide(
  referenceDoc: ImageDocument,
  currentDoc: ImageDocument,
): Promise<ImageDocument> {
  const [leftImg, rightImg] = await Promise.all([
    loadImage(referenceDoc.dataUrl),
    loadImage(currentDoc.dataUrl),
  ]);

  // Normalize both sides to a matching height (capped at 1200px so output stays crisp & lean)
  const targetH = Math.min(1200, Math.max(leftImg.naturalHeight, rightImg.naturalHeight));
  const leftW = Math.round((leftImg.naturalWidth / leftImg.naturalHeight) * targetH);
  const rightW = Math.round((rightImg.naturalWidth / rightImg.naturalHeight) * targetH);

  const headerH = 38;
  const gap = 12;
  const pad = 12;
  const totalW = pad + leftW + gap + rightW + pad;
  const totalH = pad + headerH + targetH + pad;

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;

  // Calm dark studio matte frame
  ctx.fillStyle = '#14171F';
  ctx.fillRect(0, 0, totalW, totalH);

  // Header labels
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('REFERENCE', pad + 4, pad + 24);
  ctx.fillStyle = '#F43F5E';
  ctx.fillText('CURRENT', pad + leftW + gap + 4, pad + 24);

  // Subtle center divider
  ctx.fillStyle = '#2A3042';
  ctx.fillRect(pad + leftW + Math.floor(gap / 2), pad, 1, totalH - pad * 2);

  // Draw both screenshots crisp
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(leftImg, pad, pad + headerH, leftW, targetH);
  ctx.drawImage(rightImg, pad + leftW + gap, pad + headerH, rightW, targetH);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: totalW,
    height: totalH,
    sourceLabel: 'Side-by-Side Compare',
  };
}
