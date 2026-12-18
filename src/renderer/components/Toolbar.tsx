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
      className={`titlebar-drag h-12 shrink-0 grid items-center px-3.5 border-b select-none ${
        hasImage ? 'grid-cols-[1fr_auto_1fr] gap-2' : 'grid-cols-[1fr_auto]'
      }`}
      style={{
        backgroundColor: 'var(--surface-toolbar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Left: Back navigation, document label, and quiet discard */}
      <div
        className={`titlebar-no-drag flex items-center gap-1.5 min-w-0 ${
          isMac ? 'pl-[72px]' : 'pl-1'
        }`}
      >
        {hasImage ? (
          <>
            <button
              type="button"
              onClick={onGoHome}
              title="Back to Start Screen"
              className="flex items-center gap-1.5 h-7 px-2 rounded-lg text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/8"
              style={{ color: 'var(--text-primary)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>

            <div className="w-px h-3.5 shrink-0" style={{ backgroundColor: 'var(--border-subtle)' }} />

            {sourceLabel && (
              <span
                className="text-[12px] font-medium truncate max-w-[180px] px-1"
                style={{ color: 'var(--text-muted)' }}
                title={sourceLabel}
              >
                {sourceLabel}
              </span>
            )}

            <button
              type="button"
              onClick={onDiscardCapture}
              title="Discard screenshot"
              aria-label="Discard screenshot"
              className="w-7 h-7 shrink-0 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-rose-500/12 hover:text-rose-500"
              style={{ color: 'var(--text-muted)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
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

      {/* Center: Dedicated zoom anchor when editing */}
      {hasImage && (
        <div
          className="titlebar-no-drag flex items-center rounded-lg border h-7 px-0.5"
          style={{
            backgroundColor: 'var(--surface-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={onZoomOut}
            title="Zoom Out"
            aria-label="Zoom Out"
            className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer transition-colors"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Minus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onZoomFit}
            title="Fit to Window (⌘0)"
            className="px-2 h-6 rounded-md text-[11px] font-medium tabular-nums whitespace-nowrap hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer min-w-[42px] transition-colors"
            style={{ color: 'var(--text-primary)' }}
          >
            {zoomLabel}
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            title="Zoom In"
            aria-label="Zoom In"
            className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer transition-colors"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Right: Grouped utilities, primary capture trigger, and chrome icons */}
      <div className="titlebar-no-drag flex items-center justify-end gap-1.5">
        {hasImage && (
          <>
            {/* Grouped canvas utilities inside one quiet surface */}
            <div
              className="flex items-center gap-0.5 p-0.5 rounded-lg border"
              style={{
                backgroundColor: 'var(--surface-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {hasAnnotations && (
                <button
                  type="button"
                  onClick={onClearAnnotations}
                  title="Clear all annotations"
                  className="flex items-center gap-1 h-6 px-2 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/8"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}

              <button
                type="button"
                disabled={isRunningOcr}
                onClick={onRunOcr}
                title="Extract and copy all text from screenshot as Markdown (OCR)"
                className="flex items-center gap-1.5 h-6 px-2 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 hover:bg-black/5 dark:hover:bg-white/8"
                style={{
                  backgroundColor: ocrCopied ? '#10B9811F' : 'transparent',
                  color: ocrCopied ? '#10B981' : 'var(--text-secondary)',
                }}
              >
                {isRunningOcr ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6366F1]" />
                ) : ocrCopied ? (
                  <Check className="w-3.5 h-3.5 text-[#10B981]" />
                ) : (
                  <ScanText className="w-3.5 h-3.5" />
                )}
                <span>{isRunningOcr ? 'Reading…' : ocrCopied ? 'Copied' : 'OCR'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleCompare}
                title={
                  isComparing
                    ? 'Exit side-by-side comparison'
                    : 'Compare side-by-side with a reference screenshot (e.g. Figma)'
                }
                className="flex items-center gap-1.5 h-6 px-2 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/8"
                style={{
                  backgroundColor: isComparing ? '#6366F120' : 'transparent',
                  color: isComparing ? '#6366F1' : 'var(--text-secondary)',
                }}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>{isComparing ? 'Comparing' : 'Compare'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleFloat}
                title={
                  isFloating
                    ? 'Unpin window from floating on top'
                    : 'Keep PinSnap floating above all other windows'
                }
                aria-label={isFloating ? 'Unpin window' : 'Float window on top'}
                className="flex items-center justify-center w-6 h-6 rounded-md transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/8"
                style={{
                  backgroundColor: isFloating ? '#F43F5E1F' : 'transparent',
                  color: isFloating ? '#F43F5E' : 'var(--text-secondary)',
                }}
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onCapture}
              title="Take a new screenshot"
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[12px] font-medium whitespace-nowrap border transition-colors cursor-pointer hover:brightness-95 dark:hover:brightness-110"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Camera className="w-3.5 h-3.5 text-[#F43F5E]" />
              <span>Capture</span>
            </button>

            <div className="w-px h-4" style={{ backgroundColor: 'var(--border-subtle)' }} />
          </>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer transition-colors"
          style={{ color: 'var(--text-secondary)' }}
        >
          {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Settings"
          aria-label="Settings"
          className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer transition-colors"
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
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Minimize"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void window.pinsnap?.windowMaximizeToggle()}
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Maximize"
            >
              <Square className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => void window.pinsnap?.windowClose()}
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-rose-500 hover:text-white cursor-pointer"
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
