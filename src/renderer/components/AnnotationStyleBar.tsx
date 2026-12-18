import { Trash2 } from 'lucide-react';
import {
  ACCENT_COLORS,
  REDACT_COLORS,
  type Annotation,
  type BoxFill,
  type RedactStyle,
  type SpotlightDim,
  type StrokeSize,
} from '@shared/types';
import { REDACTION_COLOR } from '../lib/imageTransforms';

const REDACT_STYLES: [RedactStyle, string][] = [
  ['solid', 'Solid'],
  ['blur', 'Blur'],
  ['pixel', 'Pixel'],
];

const STROKES: [StrokeSize, string, string][] = [
  ['s', 'S', 'Thin'],
  ['m', 'M', 'Medium'],
  ['l', 'L', 'Thick'],
];

const BOX_FILLS: [BoxFill, string][] = [
  ['tint', 'Tint'],
  ['none', 'Outline'],
];

const SPOTLIGHT_DIMS: [SpotlightDim, string][] = [
  ['light', 'Soft'],
  ['medium', 'Med'],
  ['heavy', 'Deep'],
];

interface AnnotationStyleBarProps {
  annotation: Exclude<Annotation, { kind: 'text' }>;
  onChange: (patch: Record<string, unknown>) => void;
  onDelete: () => void;
}

/** Floating contextual style controls for the selected Box, Arrow, Redact, Spotlight, or Pin. */
export function AnnotationStyleBar({
  annotation,
  onChange,
  onDelete,
}: AnnotationStyleBarProps) {
  const option = (active: boolean) =>
    `h-7 px-2 rounded-md text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
      active ? 'bg-white/18 text-white' : 'text-white/70 hover:text-white hover:bg-white/10'
    }`;

  return (
    <div
      role="toolbar"
      aria-label={`${annotation.kind} style`}
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.stopPropagation()}
      className="flex items-center gap-1 p-1 rounded-lg bg-[#14171F]/95 border border-white/15 shadow-xl backdrop-blur-md cursor-default select-none"
    >
      {/* Redact: Solid / Blur / Pixel + Solid color swatches */}
      {annotation.kind === 'blur' && (
        <>
          {REDACT_STYLES.map(([style, label]) => (
            <button
              key={style}
              type="button"
              aria-pressed={(annotation.style ?? 'solid') === style}
              onClick={() => onChange({ style })}
              className={option((annotation.style ?? 'solid') === style)}
            >
              {label}
            </button>
          ))}
          {(annotation.style ?? 'solid') === 'solid' && (
            <>
              <span className="w-px h-4 bg-white/15" />
              {REDACT_COLORS.map(({ id, name }) => {
                const active = (annotation.color ?? REDACTION_COLOR) === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={name}
                    title={name}
                    aria-pressed={active}
                    onClick={() => onChange({ color: id })}
                    className="w-6 h-7 flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`w-4 h-4 rounded-full border border-white/30 ${
                        active ? 'ring-2 ring-white' : ''
                      }`}
                      style={{ backgroundColor: id }}
                    />
                  </button>
                );
              })}
            </>
          )}
        </>
      )}

      {/* Box: Fill (Tint / Outline) + Stroke (S / M / L) + Accent colors */}
      {annotation.kind === 'box' && (
        <>
          {BOX_FILLS.map(([fill, label]) => (
            <button
              key={fill}
              type="button"
              aria-pressed={(annotation.fill ?? 'tint') === fill}
              onClick={() => onChange({ fill })}
              className={option((annotation.fill ?? 'tint') === fill)}
            >
              {label}
            </button>
          ))}
          <span className="w-px h-4 bg-white/15" />
          {STROKES.map(([size, short, name]) => (
            <button
              key={size}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={(annotation.stroke ?? 'm') === size}
              onClick={() => onChange({ stroke: size })}
              className={option((annotation.stroke ?? 'm') === size)}
            >
              {short}
            </button>
          ))}
          <span className="w-px h-4 bg-white/15" />
          {ACCENT_COLORS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={annotation.color === id}
              onClick={() => onChange({ color: id })}
              className="w-6 h-7 flex items-center justify-center cursor-pointer"
            >
              <span
                className={`w-4 h-4 rounded-full ${annotation.color === id ? 'ring-2 ring-white' : ''}`}
                style={{ backgroundColor: id }}
              />
            </button>
          ))}
        </>
      )}

      {/* Arrow: Solid / Dashed + Stroke (S / M / L) + Accent colors */}
      {annotation.kind === 'arrow' && (
        <>
          <button
            type="button"
            aria-pressed={!annotation.dashed}
            onClick={() => onChange({ dashed: false })}
            className={option(!annotation.dashed)}
          >
            Solid
          </button>
          <button
            type="button"
            aria-pressed={Boolean(annotation.dashed)}
            onClick={() => onChange({ dashed: true })}
            className={option(Boolean(annotation.dashed))}
          >
            Dashed
          </button>
          <span className="w-px h-4 bg-white/15" />
          {STROKES.map(([size, short, name]) => (
            <button
              key={size}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={(annotation.stroke ?? 'm') === size}
              onClick={() => onChange({ stroke: size })}
              className={option((annotation.stroke ?? 'm') === size)}
            >
              {short}
            </button>
          ))}
          <span className="w-px h-4 bg-white/15" />
          {ACCENT_COLORS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={annotation.color === id}
              onClick={() => onChange({ color: id })}
              className="w-6 h-7 flex items-center justify-center cursor-pointer"
            >
              <span
                className={`w-4 h-4 rounded-full ${annotation.color === id ? 'ring-2 ring-white' : ''}`}
                style={{ backgroundColor: id }}
              />
            </button>
          ))}
        </>
      )}

      {/* Spotlight: Dim strength (Soft / Med / Deep) + Border toggle */}
      {annotation.kind === 'spotlight' && (
        <>
          {SPOTLIGHT_DIMS.map(([dim, label]) => (
            <button
              key={dim}
              type="button"
              aria-pressed={(annotation.dim ?? 'medium') === dim}
              onClick={() => onChange({ dim })}
              className={option((annotation.dim ?? 'medium') === dim)}
            >
              {label}
            </button>
          ))}
          <span className="w-px h-4 bg-white/15" />
          <button
            type="button"
            aria-pressed={annotation.border !== false}
            onClick={() => onChange({ border: annotation.border === false })}
            className={option(annotation.border !== false)}
          >
            Rim
          </button>
        </>
      )}

      {/* Pin: Accent colors */}
      {annotation.kind === 'pin' && (
        <>
          {ACCENT_COLORS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={annotation.color === id}
              onClick={() => onChange({ color: id })}
              className="w-6 h-7 flex items-center justify-center cursor-pointer"
            >
              <span
                className={`w-4 h-4 rounded-full ${annotation.color === id ? 'ring-2 ring-white' : ''}`}
                style={{ backgroundColor: id }}
              />
            </button>
          ))}
        </>
      )}

      <span className="w-px h-4 bg-white/15" />
      <button
        type="button"
        aria-label="Delete annotation"
        title="Delete (Del)"
        onClick={onDelete}
        className="w-7 h-7 rounded-md flex items-center justify-center text-white/70 hover:text-white hover:bg-[#BE123C] cursor-pointer transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
