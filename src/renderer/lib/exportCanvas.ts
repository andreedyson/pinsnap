import type { Annotation, ImageDocument } from '@shared/types';

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Renders the base screenshot + blur redactions + highlight boxes + arrows + numbered pins
 * at crisp 2x HiDPI resolution so exported PNGs look razor-sharp for humans & vision models.
 */
export async function renderAnnotatedPng(
  doc: ImageDocument,
  annotations: Annotation[],
): Promise<string> {
  const img = await loadImage(doc.dataUrl);
  const naturalW = img.naturalWidth || doc.width;
  const naturalH = img.naturalHeight || doc.height;

  // Render at crisp HiDPI up to 2400px on the longest edge — razor-sharp for vision models while keeping PNGs lightweight
  const maxDimension = 2400;
  const targetScale = Math.min(2, maxDimension / Math.max(naturalW, naturalH, 1));
  const scale = Math.max(1, targetScale);
  const width = Math.round(naturalW * scale);
  const height = Math.round(naturalH * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Base screenshot
  ctx.drawImage(img, 0, 0, width, height);

  // Proportional sizing relative to canvas dimensions so pins/strokes look balanced on any screenshot
  const baseUnit = Math.max(12, Math.min(width, height) * 0.022);

  // 2. Blur / Redact regions (true irreversible pixelation + gaussian softening)
  for (const ann of annotations) {
    if (ann.kind !== 'blur') continue;
    const rx = Math.round(ann.x * width);
    const ry = Math.round(ann.y * height);
    const rw = Math.max(4, Math.round(ann.width * width));
    const rh = Math.max(4, Math.round(ann.height * height));

    const pixelSize = Math.max(8, Math.round(ann.intensity * scale * 0.85));
    const tinyW = Math.max(2, Math.ceil(rw / pixelSize));
    const tinyH = Math.max(2, Math.ceil(rh / pixelSize));

    const off = document.createElement('canvas');
    off.width = tinyW;
    off.height = tinyH;
    const offCtx = off.getContext('2d');
    if (offCtx) {
      offCtx.imageSmoothingEnabled = true;
      offCtx.drawImage(canvas, rx, ry, rw, rh, 0, 0, tinyW, tinyH);

      ctx.save();
      drawRoundedRect(ctx, rx, ry, rw, rh, 6 * scale);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, tinyW, tinyH, rx, ry, rw, rh);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.restore();
      ctx.imageSmoothingEnabled = true;
    }
  }

  // 2.5 Spotlight Dimming Mask (dims everything outside spotlight rectangles)
  const spotlights = annotations.filter((a) => a.kind === 'spotlight');
  if (spotlights.length > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    for (const sp of spotlights) {
      if (sp.kind !== 'spotlight') continue;
      const sx = sp.x * width;
      const sy = sp.y * height;
      const sw = sp.width * width;
      const sh = sp.height * height;
      const r = Math.min(8 * scale, sw / 2, sh / 2);
      ctx.moveTo(sx + r, sy);
      ctx.arcTo(sx + sw, sy, sx + sw, sy + sh, r);
      ctx.arcTo(sx + sw, sy + sh, sx, sy + sh, r);
      ctx.arcTo(sx, sy + sh, sx, sy, r);
      ctx.arcTo(sx, sy, sx + sw, sy, r);
      ctx.closePath();
    }
    ctx.fillStyle = 'rgba(4, 6, 12, 0.74)';
    ctx.fill('evenodd');

    // Subtle lift + crisp bright rim around each illuminated spotlight area so it pops on dark & light UIs
    for (const sp of spotlights) {
      if (sp.kind !== 'spotlight') continue;
      drawRoundedRect(ctx, sp.x * width, sp.y * height, sp.width * width, sp.height * height, 8 * scale);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = Math.max(2.5, 2 * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Highlight Boxes
  for (const ann of annotations) {
    if (ann.kind !== 'box') continue;
    const rx = ann.x * width;
    const ry = ann.y * height;
    const rw = ann.width * width;
    const rh = ann.height * height;
    const strokeW = Math.max(3, baseUnit * 0.16);

    ctx.save();
    drawRoundedRect(ctx, rx, ry, rw, rh, 8 * scale);
    ctx.fillStyle = `${ann.color}1A`;
    ctx.fill();
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = ann.color;
    ctx.stroke();

    if (typeof ann.pinNumber === 'number') {
      const badgeR = Math.max(14, baseUnit * 0.65);
      drawNumberBadge(ctx, rx, ry, badgeR, ann.pinNumber, ann.color, scale);
    }
    ctx.restore();
  }

  // 4. Directional Arrows
  for (const ann of annotations) {
    if (ann.kind !== 'arrow') continue;
    const x1 = ann.x1 * width;
    const y1 = ann.y1 * height;
    const x2 = ann.x2 * width;
    const y2 = ann.y2 * height;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const strokeW = Math.max(4, baseUnit * 0.2);
    const headLen = Math.max(16, baseUnit * 0.95);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 8 * scale;
    ctx.shadowOffsetY = 2 * scale;

    // White outline for crisp contrast against dark or light UIs
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(angle) * (headLen * 0.65), y2 - Math.sin(angle) * (headLen * 0.65));
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = strokeW + 3 * scale;
    ctx.stroke();

    ctx.strokeStyle = ann.color;
    ctx.lineWidth = strokeW;
    ctx.stroke();

    // Arrowhead triangle
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6),
    );
    ctx.lineTo(
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6),
    );
    ctx.closePath();
    ctx.fillStyle = ann.color;
    ctx.fill();
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    ctx.restore();
  }

  // 5. Text Labels
  for (const ann of annotations) {
    if (ann.kind !== 'text' || !ann.text.trim()) continue;
    const tx = ann.x * width;
    const ty = ann.y * height;
    const fontSize = Math.max(15, Math.min(28, Math.round(baseUnit * 0.85)));

    ctx.save();
    ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif`;
    const metrics = ctx.measureText(ann.text);
    const padX = Math.round(fontSize * 0.65);
    const padY = Math.round(fontSize * 0.4);
    const pillW = metrics.width + padX * 2;
    const pillH = fontSize + padY * 2;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 10 * scale;
    ctx.shadowOffsetY = 3 * scale;

    drawRoundedRect(ctx, tx - pillW / 2, ty - pillH / 2, pillW, pillH, 8 * scale);
    ctx.fillStyle = ann.color;
    ctx.fill();
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ann.text, tx, ty + scale * 0.5);
    ctx.restore();
  }

  // 6. Numbered Pins (drawn on top so they are always unobstructed)
  const pinRadius = Math.max(16, Math.min(34, baseUnit * 0.85));
  for (const ann of annotations) {
    if (ann.kind !== 'pin') continue;
    const cx = ann.x * width;
    const cy = ann.y * height;
    drawNumberBadge(ctx, cx, cy, pinRadius, ann.number, ann.color, scale);
  }

  return canvas.toDataURL('image/png');
}

function drawNumberBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  num: number,
  color: string,
  scale: number,
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 10 * scale;
  ctx.shadowOffsetY = 3 * scale;

  // Outer white halo ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 2.5 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Inner colored circle
  ctx.shadowColor = 'transparent';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  // Bold centered number
  const fontSize = Math.round(radius * (num >= 10 ? 1.05 : 1.2));
  ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), cx, cy + scale * 0.6);
  ctx.restore();
}
