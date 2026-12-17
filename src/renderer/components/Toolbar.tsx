import {
  ArrowUpRight,
  Camera,
  Droplets,
  MapPin,
  Minus,
  Moon,
  Plus,
  Redo2,
  Settings,
  Square,
  Sun,
  Undo2,
  X,
} from 'lucide-react';
import { ACCENT_COLORS, type AccentColor, type ToolType } from '@shared/types';

interface ToolbarProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  activeColor: AccentColor;
  onSelectColor: (color: AccentColor) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number | 'fit';
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  hasImage: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onCapture: () => void;
  onOpenSettings: () => void;
}

const TOOLS: { id: ToolType; label: string; keyHint: string; Icon: typeof MapPin }[] = [
  { id: 'pin', label: 'Pin', keyHint: '1', Icon: MapPin },
  { id: 'box', label: 'Box', keyHint: '2', Icon: Square },
  { id: 'arrow', label: 'Arrow', keyHint: '3', Icon: ArrowUpRight },
  { id: 'blur', label: 'Blur', keyHint: '4', Icon: Droplets },
];

export function Toolbar({
  activeTool,
  onSelectTool,
  activeColor,
  onSelectColor,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  hasImage,
  isDark,
  onToggleTheme,
  onCapture,
  onOpenSettings,
}: ToolbarProps) {
  const isMac = window.pinsnap?.platform === 'darwin';
  const zoomLabel = zoom === 'fit' ? 'Fit' : `${Math.round(zoom * 100)}%`;

  return (
    <header
      className="titlebar-drag h-11 shrink-0 flex items-center justify-between px-3 border-b select-none"
      style={{
        backgroundColor: 'var(--surface-toolbar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Left: Brand / traffic-light clearance */}
      <div className={`flex items-center gap-2.5 ${isMac ? 'pl-[70px]' : 'pl-1'}`}>
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded-[6px] bg-[#161926] border border-white/10 flex items-center justify-center shadow-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E] ring-1 ring-white/80" />
          </div>
          <span
            className="text-[13px] font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            PinSnap
          </span>
        </div>
      </div>

      {/* Center: Studio Tools + Accent Dots + Undo/Redo + Zoom */}
      <div className="titlebar-no-drag flex items-center gap-2">
        {/* Tool Pills */}
        <div
          className="flex items-center p-0.5 rounded-lg border"
          style={{
            backgroundColor: 'var(--surface-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {TOOLS.map(({ id, label, keyHint, Icon }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTool(id)}
                title={`${label} (${keyHint})`}
                className="flex items-center gap-1.5 px-2.5 h-7 rounded-md text-[12px] font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--surface-elevated)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                <Icon className="w-3.5 h-3.5" strokeWidth={2} />
                <span>{label}</span>
                <kbd
                  className="text-[10px] font-mono px-1 rounded opacity-55"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {keyHint}
                </kbd>
              </button>
            );
          })}
        </div>

        <div className="w-px h-4" style={{ backgroundColor: 'var(--border-subtle)' }} />

        {/* Curated 4-Color Accent Picker */}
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
                className="w-4 h-4 rounded-full transition-transform cursor-pointer flex items-center justify-center"
                style={{
                  backgroundColor: c.id,
                  transform: selected ? 'scale(1.15)' : 'scale(1)',
                  boxShadow: selected
                    ? `0 0 0 2px var(--surface-toolbar), 0 0 0 3.5px ${c.id}`
                    : 'none',
                }}
              />
            );
          })}
        </div>

        <div className="w-px h-4" style={{ backgroundColor: 'var(--border-subtle)' }} />

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (⌘Z)"
            className="w-7 h-7 rounded-md flex items-center justify-center transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (⌘⇧Z)"
            className="w-7 h-7 rounded-md flex items-center justify-center transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {hasImage && (
          <>
            <div className="w-px h-4" style={{ backgroundColor: 'var(--border-subtle)' }} />
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onZoomOut}
                title="Zoom Out"
                className="w-6 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onZoomFit}
                title="Fit to Window (⌘0)"
                className="px-1.5 h-7 rounded-md text-[11px] font-medium tabular-nums hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer min-w-[42px]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {zoomLabel}
              </button>
              <button
                type="button"
                onClick={onZoomIn}
                title="Zoom In"
                className="w-6 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Right: Capture + Theme + Settings (+ Windows controls) */}
      <div className="titlebar-no-drag flex items-center gap-1.5">
        <button
          type="button"
          onClick={onCapture}
          title="Capture Screen Region"
          className="flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12px] font-medium border transition-colors cursor-pointer hover:brightness-95 dark:hover:brightness-110"
          style={{
            backgroundColor: 'var(--surface-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Camera className="w-3.5 h-3.5 text-[#F43F5E]" />
          <span>Capture</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Settings"
          className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        {!isMac && (
          <div
            className="flex items-center ml-1 pl-1.5 border-l gap-0.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => void window.pinsnap?.windowMinimize()}
              className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Minimize"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void window.pinsnap?.windowMaximizeToggle()}
              className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Maximize"
            >
              <Square className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => void window.pinsnap?.windowClose()}
              className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-rose-500 hover:text-white cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
