import { SPOTLIGHT_DIM_ALPHA, type Annotation, type ImageDocument, type StrokeSize } from '@shared/types';
import { getExportScale, getTextFontSize, getTextPaint, TEXT_LAYOUT } from '@shared/textStyle';
import { burnRedactions, loadImage } from './imageTransforms';

const STROKE_MULT: Record<StrokeSize, number> = { s: 0.7, m: 1, l: 1.45 };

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
 * Renders the base screenshot + redactions + highlight boxes + arrows + numbered pins
 * at crisp 2x HiDPI resolution so exported PNGs look razor-sharp for humans & vision models.
 */
export async function renderAnnotatedPng(
  doc: ImageDocument,
  annotations: Annotation[],
): Promise<string> {
  // Redact at the original resolution, so upscaling cannot smear covered pixels outwards
  const img = await loadImage((await burnRedactions(doc, annotations)).dataUrl);
  const naturalW = img.naturalWidth || doc.width;
  const naturalH = img.naturalHeight || doc.height;

  // Render at crisp HiDPI up to 2400px on the longest edge — razor-sharp for vision models while keeping PNGs lightweight
  const scale = getExportScale(naturalW, naturalH);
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

  // 2. Spotlight Dimming Mask (dims everything outside spotlight rectangles)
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
    const dimLevel = spotlights[spotlights.length - 1];
    const alpha =
      dimLevel && dimLevel.kind === 'spotlight'
        ? SPOTLIGHT_DIM_ALPHA[dimLevel.dim ?? 'medium']
        : SPOTLIGHT_DIM_ALPHA.medium;
    ctx.fillStyle = `rgba(4, 6, 12, ${alpha})`;
    ctx.fill('evenodd');

    // Subtle lift + optional crisp bright rim around each illuminated spotlight area
    for (const sp of spotlights) {
      if (sp.kind !== 'spotlight') continue;
      if (sp.border === false) continue;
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
    const strokeW = Math.max(2.5, baseUnit * 0.16 * STROKE_MULT[ann.stroke ?? 'm']);

    ctx.save();
    drawRoundedRect(ctx, rx, ry, rw, rh, 8 * scale);
    if ((ann.fill ?? 'tint') === 'tint') {
      ctx.fillStyle = `${ann.color}1A`;
      ctx.fill();
    }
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
    const mult = STROKE_MULT[ann.stroke ?? 'm'];
    const strokeW = Math.max(3, baseUnit * 0.2 * mult);
    const headLen = Math.max(14, baseUnit * 0.95 * (0.85 + 0.15 * mult));

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 8 * scale;
    ctx.shadowOffsetY = 2 * scale;

    // White outline for crisp contrast against dark or light UIs
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (ann.dashed) {
      ctx.setLineDash([strokeW * 2.4, strokeW * 1.8]);
    }
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(angle) * (headLen * 0.65), y2 - Math.sin(angle) * (headLen * 0.65));
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = strokeW + 3 * scale;
    ctx.stroke();

    ctx.strokeStyle = ann.color;
    ctx.lineWidth = strokeW;
    ctx.stroke();
    ctx.setLineDash([]);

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
    const fontSize = getTextFontSize(naturalW, naturalH, ann.size);
    const paint = getTextPaint(ann.color, ann.look);

    ctx.save();
    ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    if (paint.fill) {
      const pillW = ctx.measureText(ann.text).width + fontSize * TEXT_LAYOUT.padX * 2;
      const pillH = fontSize * (1 + TEXT_LAYOUT.padY * 2);
      const border = fontSize * TEXT_LAYOUT.border;
      // The border sits outside the pill, as in the editor
      const drawPill = (grow: number) =>
        drawRoundedRect(
          ctx,
          tx - pillW / 2 - grow,
          ty - pillH / 2 - grow,
          pillW + grow * 2,
          pillH + grow * 2,
          fontSize * TEXT_LAYOUT.radius + grow,
        );
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = fontSize * 0.5;
      ctx.shadowOffsetY = fontSize * 0.15;
      drawPill(border);
      ctx.fillStyle = paint.border ?? paint.fill;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      drawPill(0);
      ctx.fillStyle = paint.fill;
      ctx.fill();
    }

    if (paint.halo) {
      ctx.strokeStyle = paint.halo;
      ctx.lineWidth = fontSize * 0.22;
      ctx.strokeText(ann.text, tx, ty);
    }
    ctx.fillStyle = paint.text;
    ctx.fillText(ann.text, tx, ty);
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
