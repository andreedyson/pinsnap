import { Trash2 } from 'lucide-react';
import {
  ACCENT_COLORS,
  type TextAnnotation,
  type TextLook,
  type TextSize,
  type TextStyle,
} from '@shared/types';

const LOOKS: [TextLook, string][] = [
  ['filled', 'Filled'],
  ['light', 'Light'],
  ['plain', 'Plain'],
];
const SIZES: [TextSize, string, string][] = [
  ['s', 'S', 'Small'],
  ['m', 'M', 'Medium'],
  ['l', 'L', 'Large'],
];

interface TextStyleBarProps {
  label: TextAnnotation;
  onChange: (patch: Partial<TextStyle>) => void;
  onDelete: () => void;
}

/** Floating controls for the selected text label. */
export function TextStyleBar({ label, onChange, onDelete }: TextStyleBarProps) {
  const option = (active: boolean) =>
    `h-7 px-2 rounded-md text-[12px] font-medium cursor-pointer ${
      active ? 'bg-white/18 text-white' : 'text-white/70 hover:text-white hover:bg-white/10'
    }`;

  return (
    <div
      role="toolbar"
      aria-label="Text style"
      // Keep focus in the label, so its style can change while typing
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.stopPropagation()}
      className="flex items-center gap-1 p-1 rounded-lg bg-[#14171F] border border-white/15 shadow-xl cursor-default select-none"
    >
      {LOOKS.map(([look, name]) => (
        <button
          key={look}
          type="button"
          aria-pressed={(label.look ?? 'filled') === look}
          onClick={() => onChange({ look })}
          className={option((label.look ?? 'filled') === look)}
        >
          {name}
        </button>
      ))}
      <span className="w-px h-4 bg-white/15" />
      {SIZES.map(([size, short, name]) => (
        <button
          key={size}
          type="button"
          aria-label={name}
          title={name}
          aria-pressed={(label.size ?? 'm') === size}
          onClick={() => onChange({ size })}
          className={option((label.size ?? 'm') === size)}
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
          aria-pressed={label.color === id}
          onClick={() => onChange({ color: id })}
          className="w-6 h-7 flex items-center justify-center cursor-pointer"
        >
          <span
            className={`w-4 h-4 rounded-full ${label.color === id ? 'ring-2 ring-white' : ''}`}
            style={{ backgroundColor: id }}
          />
        </button>
      ))}
      <span className="w-px h-4 bg-white/15" />
      <button
        type="button"
        aria-label="Delete label"
        title="Delete label"
        onClick={onDelete}
        className="w-7 h-7 rounded-md flex items-center justify-center text-white/70 hover:text-white hover:bg-[#BE123C] cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
