import {
  ArrowLeft,
  Camera,
  Check,
  Columns2,
  Loader2,
  Minus,
  Moon,
  Pin,
  Plus,
  RotateCcw,
  ScanText,
  Settings,
  Square,
  Sun,
  Trash2,
  X,
} from 'lucide-react';

interface ToolbarProps {
  hasImage: boolean;
  sourceLabel?: string;
  hasAnnotations: boolean;
  isComparing: boolean;
  isRunningOcr: boolean;
  ocrCopied: boolean;
  isFloating: boolean;
  onGoHome: () => void;
  onDiscardCapture: () => void;
  onClearAnnotations: () => void;
  onToggleCompare: () => void;
  onRunOcr: () => void;
  onToggleFloat: () => void;
  zoom: number | 'fit';
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onCapture: () => void;
  onOpenSettings: () => void;
}

export function Toolbar({
  hasImage,
  sourceLabel,
  hasAnnotations,
  isComparing,
  isRunningOcr,
  ocrCopied,
  isFloating,
  onGoHome,
  onDiscardCapture,
  onClearAnnotations,
  onToggleCompare,
  onRunOcr,
  onToggleFloat,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  isDark,
  onToggleTheme,
  onCapture,
  onOpenSettings,
}: ToolbarProps) {
  const isMac = window.pinsnap?.platform === 'darwin';
  const zoomLabel = zoom === 'fit' ? 'Fit' : `${Math.round(zoom * 100)}%`;

  return (
    <header
      data-tauri-drag-region
      className="titlebar-drag h-12 shrink-0 flex items-center justify-between px-3.5 border-b select-none"
      style={{
        backgroundColor: 'var(--surface-toolbar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Left: Clear Back button when editing, or clean Brand on Home */}
      <div className={`titlebar-no-drag flex items-center gap-2 ${isMac ? 'pl-[72px]' : 'pl-1'}`}>
        {hasImage ? (
          <>
            <button
              type="button"
              onClick={onGoHome}
              title="Back to Start Screen"
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12.5px] font-medium border transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/8"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>

            <button
              type="button"
              onClick={onDiscardCapture}
              title="Discard this screenshot (and delete if saved)"
              className="flex items-center gap-1 h-7 px-2 rounded-md text-[12px] font-medium border transition-colors cursor-pointer hover:bg-rose-500/15 hover:border-rose-500/50 hover:text-rose-400"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Discard</span>
            </button>

            {sourceLabel && (
              <span
                className="text-[12px] font-medium truncate max-w-[200px] pl-1"
                style={{ color: 'var(--text-muted)' }}
              >
                {sourceLabel}
              </span>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2">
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
        )}
      </div>

      {/* Right: Calm, minimal controls */}
      <div className="titlebar-no-drag flex items-center gap-2">
        {hasImage && (
          <>
            {hasAnnotations && (
              <button
                type="button"
                onClick={onClearAnnotations}
                title="Clear all annotations"
                className="flex items-center gap-1 h-7 px-2 rounded-md text-[12px] font-medium transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/8"
                style={{ color: 'var(--text-secondary)' }}
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}

            {/* Compact Zoom Control */}
            <div
              className="flex items-center rounded-md border h-7 px-0.5"
              style={{
                backgroundColor: 'var(--surface-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={onZoomOut}
                title="Zoom Out"
                className="w-6 h-6 rounded flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onZoomFit}
                title="Fit to Window (⌘0)"
                className="px-1.5 h-6 rounded text-[11px] font-medium tabular-nums hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer min-w-[38px]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {zoomLabel}
              </button>
              <button
                type="button"
                onClick={onZoomIn}
                title="Zoom In"
                className="w-6 h-6 rounded flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              disabled={isRunningOcr}
              onClick={onRunOcr}
              title="Extract and copy all text from screenshot as Markdown (OCR)"
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12px] font-medium border transition-all cursor-pointer disabled:opacity-50 hover:bg-black/5 dark:hover:bg-white/8"
              style={{
                backgroundColor: ocrCopied ? '#10B98122' : 'var(--surface-elevated)',
                borderColor: ocrCopied ? '#10B981' : 'var(--border-subtle)',
                color: ocrCopied ? '#10B981' : 'var(--text-primary)',
              }}
            >
              {isRunningOcr ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6366F1]" />
              ) : ocrCopied ? (
                <Check className="w-3.5 h-3.5 text-[#10B981]" />
              ) : (
                <ScanText className="w-3.5 h-3.5 text-[#6366F1]" />
              )}
              <span>{isRunningOcr ? 'Reading…' : ocrCopied ? 'Copied!' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleCompare}
              title={
                isComparing
                  ? 'Exit side-by-side comparison'
                  : 'Compare side-by-side with a reference screenshot (e.g. Figma)'
              }
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12px] font-medium border transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/8"
              style={{
                backgroundColor: isComparing ? '#6366F11E' : 'var(--surface-elevated)',
                borderColor: isComparing ? '#6366F1' : 'var(--border-subtle)',
                color: isComparing ? '#6366F1' : 'var(--text-primary)',
              }}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>{isComparing ? 'Exit Compare' : 'Compare'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleFloat}
              title={
                isFloating
                  ? 'Unpin window from floating on top'
                  : 'Keep PinSnap floating above all other windows'
              }
              className="flex items-center gap-1 h-7 px-2 rounded-md text-[12px] font-medium border transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/8"
              style={{
                backgroundColor: isFloating ? '#F43F5E1E' : 'var(--surface-elevated)',
                borderColor: isFloating ? '#F43F5E' : 'var(--border-subtle)',
                color: isFloating ? '#F43F5E' : 'var(--text-primary)',
              }}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>{isFloating ? 'Pinned' : 'Float'}</span>
            </button>

            <button
              type="button"
              onClick={onCapture}
              title="Take a new screenshot"
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12px] font-medium border transition-colors cursor-pointer hover:brightness-95 dark:hover:brightness-110"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Camera className="w-3.5 h-3.5 text-[#F43F5E]" />
              <span>New Capture</span>
            </button>

            <div className="w-px h-4" style={{ backgroundColor: 'var(--border-subtle)' }} />
          </>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Settings"
          className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer"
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
