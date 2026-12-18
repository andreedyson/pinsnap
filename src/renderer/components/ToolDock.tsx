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
  hasSelection?: boolean;
}

interface ToolDef {
  id: ToolType;
  label: string;
  keyHint: string;
  hint: string;
  Icon: typeof MapPin;
}

const TOOL_GROUPS: ToolDef[][] = [
  [
    {
      id: 'pin',
      label: 'Pin',
      keyHint: '1',
      hint: 'Click screenshot to drop a numbered pin',
      Icon: MapPin,
    },
    {
      id: 'box',
      label: 'Box',
      keyHint: '2',
      hint: 'Drag to highlight an area with a numbered note',
      Icon: Square,
    },
    {
      id: 'arrow',
      label: 'Arrow',
      keyHint: '3',
      hint: 'Drag to point at an element',
      Icon: ArrowUpRight,
    },
    {
      id: 'text',
      label: 'Text',
      keyHint: 'T',
      hint: 'Click screenshot to place a text label',
      Icon: Type,
    },
  ],
  [
    {
      id: 'blur',
      label: 'Redact',
      keyHint: '4',
      hint: 'Drag over private info to cover it permanently',
      Icon: Droplets,
    },
    {
      id: 'spotlight',
      label: 'Spotlight',
      keyHint: '5',
      hint: 'Drag to illuminate an area and dim the rest',
      Icon: Focus,
    },
    {
      id: 'crop',
      label: 'Crop',
      keyHint: '6',
      hint: 'Drag to select the region to keep, then press Enter',
      Icon: Crop,
    },
  ],
  [
    {
      id: 'eyedropper',
      label: 'Color',
      keyHint: 'I',
      hint: 'Click any pixel to copy its #HEX value',
      Icon: Pipette,
    },
  ],
];

const ALL_TOOLS = TOOL_GROUPS.flat();

export function ToolDock({
  activeTool,
  onSelectTool,
  activeColor,
  onSelectColor,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  hasSelection = false,
}: ToolDockProps) {
  const currentTool = ALL_TOOLS.find((t) => t.id === activeTool) ?? ALL_TOOLS[0];
  const showColorSwatches =
    activeTool === 'pin' ||
    activeTool === 'box' ||
    activeTool === 'arrow' ||
    activeTool === 'text';

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none select-none">
      {/* Quiet contextual micro-caption */}
      <div
        className="flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[11px] font-medium backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface-canvas) 78%, transparent)',
          color: 'var(--text-muted)',
        }}
      >
        <span>{currentTool.hint}</span>
        {hasSelection && (
          <>
            <span className="opacity-40">·</span>
            <span className="flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
              <kbd
                className="px-1 py-px rounded text-[10px] font-mono border"
                style={{
                  backgroundColor: 'var(--surface-panel)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Del
              </kbd>
              <span>remove</span>
            </span>
          </>
        )}
      </div>

      {/* Compact Grouped Floating Studio Dock */}
      <div
        className="pointer-events-auto flex items-center gap-1.5 px-2 py-1.5 rounded-2xl border shadow-xl backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface-panel) 94%, transparent)',
          borderColor: 'var(--border-strong)',
          boxShadow: '0 12px 32px -8px rgba(0, 0, 0, 0.32)',
        }}
      >
        {TOOL_GROUPS.map((group, groupIdx) => (
          <div key={groupIdx} className="flex items-center gap-0.5">
            {groupIdx > 0 && (
              <div
                className="w-px h-4 mx-1 shrink-0"
                style={{ backgroundColor: 'var(--border-subtle)' }}
              />
            )}
            {group.map(({ id, label, keyHint, Icon }) => {
              const active = activeTool === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTool(id)}
                  title={`${label} (${keyHint})`}
                  aria-label={`${label} (${keyHint})`}
                  aria-pressed={active}
                  className={`flex items-center justify-center gap-1.5 h-8 rounded-xl text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'px-3 text-white'
                      : 'w-8 hover:bg-black/5 dark:hover:bg-white/8'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-primary)',
                          boxShadow:
                            'inset 0 1px 0 rgba(255,255,255,0.22), 0 2px 8px rgba(244, 63, 94, 0.28)',
                        }
                      : { color: 'var(--text-secondary)' }
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={active ? 2.2 : 1.9} />
                  {active && <span>{label}</span>}
                </button>
              );
            })}
          </div>
        ))}

        {/* Color swatches for colored markup tools */}
        {showColorSwatches && (
          <>
            <div
              className="w-px h-4 mx-0.5 shrink-0"
              style={{ backgroundColor: 'var(--border-subtle)' }}
            />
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
                    className="w-3.5 h-3.5 rounded-full transition-transform cursor-pointer"
                    style={{
                      backgroundColor: c.id,
                      transform: selected ? 'scale(1.2)' : 'scale(1)',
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

        <div
          className="w-px h-4 mx-0.5 shrink-0"
          style={{ backgroundColor: 'var(--border-subtle)' }}
        />

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (⌘Z)"
            aria-label="Undo"
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/8"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (⌘⇧Z)"
            aria-label="Redo"
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/8"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
