import {
  ArrowUpRight,
  Crop,
  Droplets,
  Focus,
  MapPin,
  Pipette,
  Redo2,
  Square,
  Type,
  Undo2,
} from 'lucide-react';
import { ACCENT_COLORS, type AccentColor, type ToolType } from '@shared/types';

interface ToolDockProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  activeColor: AccentColor;
  onSelectColor: (color: AccentColor) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

const TOOLS: {
  id: ToolType;
  label: string;
  keyHint: string;
  hint: string;
  Icon: typeof MapPin;
}[] = [
  {
    id: 'pin',
    label: 'Pin',
    keyHint: '1',
    hint: 'Click anywhere on the screenshot to drop a numbered pin',
    Icon: MapPin,
  },
  {
    id: 'box',
    label: 'Box',
    keyHint: '2',
    hint: 'Drag across an area to highlight it with a numbered note',
    Icon: Square,
  },
  {
    id: 'arrow',
    label: 'Arrow',
    keyHint: '3',
    hint: 'Drag to draw a pointer arrow',
    Icon: ArrowUpRight,
  },
  {
    id: 'blur',
    label: 'Redact',
    keyHint: '4',
    hint: 'Drag over emails, keys, or private text to cover them permanently',
    Icon: Droplets,
  },
  {
    id: 'spotlight',
    label: 'Spotlight',
    keyHint: '5',
    hint: 'Drag over an area to spotlight it and dim the rest',
    Icon: Focus,
  },
  {
    id: 'crop',
    label: 'Crop',
    keyHint: '6',
    hint: 'Drag to select the region to keep, then click Apply Crop',
    Icon: Crop,
  },
  {
    id: 'text',
    label: 'Text',
    keyHint: 'T',
    hint: 'Click anywhere on the screenshot to add a text label',
    Icon: Type,
  },
  {
    id: 'eyedropper',
    label: 'Color',
    keyHint: 'I',
    hint: 'Hover and click any pixel to copy its #HEX color',
    Icon: Pipette,
  },
];

export function ToolDock({
  activeTool,
  onSelectTool,
  activeColor,
  onSelectColor,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: ToolDockProps) {
  const currentTool = TOOLS.find((t) => t.id === activeTool) ?? TOOLS[0];

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none select-none">
      {/* Contextual 1-line beginner hint */}
      <div
        className="px-3 py-1 rounded-full text-[11.5px] font-medium border shadow-xs backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface-panel) 88%, transparent)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        {currentTool.hint}
      </div>

      {/* Floating Studio Dock */}
      <div
        className="pointer-events-auto flex items-center gap-2 px-2 py-1.5 rounded-2xl border shadow-xl backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface-panel) 94%, transparent)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* 4 Tools */}
        <div className="flex items-center gap-0.5">
          {TOOLS.map(({ id, label, keyHint, Icon }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTool(id)}
                title={`${label} (${keyHint})`}
                className="flex items-center gap-1.5 px-3 h-8 rounded-xl text-[12.5px] font-medium transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? '#F43F5E' : 'transparent',
                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                }}
              >
                <Icon className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Show color swatches only for colored tools */}
        {activeTool !== 'blur' &&
          activeTool !== 'spotlight' &&
          activeTool !== 'crop' &&
          activeTool !== 'eyedropper' && (
          <>
            <div className="w-px h-5" style={{ backgroundColor: 'var(--border-subtle)' }} />
            <div className="flex items-center gap-1.5 px-1">
              {ACCENT_COLORS.map((c) => {
                const selected = activeColor === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectColor(c.id)}
                    title={c.name}
                    aria-label={`Color ${c.name}`}
                    className="w-4 h-4 rounded-full transition-transform cursor-pointer"
                    style={{
                      backgroundColor: c.id,
                      transform: selected ? 'scale(1.18)' : 'scale(1)',
                      boxShadow: selected
                        ? `0 0 0 2px var(--surface-panel), 0 0 0 3.5px ${c.id}`
                        : 'none',
                    }}
                  />
                );
              })}
            </div>
          </>
        )}

        <div className="w-px h-5" style={{ backgroundColor: 'var(--border-subtle)' }} />

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (⌘Z)"
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (⌘⇧Z)"
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
