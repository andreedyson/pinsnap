import { Camera, ClipboardPaste, Sparkles, Upload } from 'lucide-react';

interface EmptyStateProps {
  hotkeyLabel: string;
  onCapture: () => void;
  onPaste: () => void;
  onOpenFilePicker: () => void;
  onLoadSample: () => void;
}

export function EmptyState({
  hotkeyLabel,
  onCapture,
  onPaste,
  onOpenFilePicker,
  onLoadSample,
}: EmptyStateProps) {
  const isMac = window.pinsnap?.platform === 'darwin';

  return (
    <div className="flex-1 h-full studio-dot-grid flex items-center justify-center p-8">
      <div className="w-full max-w-[540px] text-center space-y-6">
        {/* Crisp Brand Mark */}
        <div className="flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-[#141724] border border-white/10 shadow-xl flex items-center justify-center relative">
            <div className="w-8 h-8 rounded-full bg-[#F43F5E] ring-2 ring-white flex items-center justify-center text-white font-bold text-[15px] shadow-md">
              1
            </div>
          </div>
          <div>
            <h1
              className="text-[20px] font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Drop pins. Copy a structured AI prompt.
            </h1>
            <p className="text-[13px] mt-1" style={{ color: 'var(--text-secondary)' }}>
              Capture any screen region, paste a screenshot, or drag a PNG here to start annotating.
            </p>
          </div>
        </div>

        {/* 3 Clean Action Cards */}
        <div className="grid grid-cols-3 gap-3">
          <button
            type="button"
            onClick={onCapture}
            className="group rounded-xl p-4 border text-left transition-all cursor-pointer hover:border-[#F43F5E]/60"
            style={{
              backgroundColor: 'var(--surface-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="w-8 h-8 rounded-lg bg-[#F43F5E]/12 text-[#F43F5E] flex items-center justify-center mb-3">
              <Camera className="w-4 h-4" />
            </div>
            <div className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Capture Screen
            </div>
            <div className="mt-1.5">
              <kbd
                className="text-[11px] font-mono px-1.5 py-0.5 rounded border"
                style={{
                  backgroundColor: 'var(--surface-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                {hotkeyLabel}
              </kbd>
            </div>
          </button>

          <button
            type="button"
            onClick={onPaste}
            className="group rounded-xl p-4 border text-left transition-all cursor-pointer hover:border-[#6366F1]/60"
            style={{
              backgroundColor: 'var(--surface-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="w-8 h-8 rounded-lg bg-[#6366F1]/12 text-[#6366F1] flex items-center justify-center mb-3">
              <ClipboardPaste className="w-4 h-4" />
            </div>
            <div className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Paste Clipboard
            </div>
            <div className="mt-1.5">
              <kbd
                className="text-[11px] font-mono px-1.5 py-0.5 rounded border"
                style={{
                  backgroundColor: 'var(--surface-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                {isMac ? '⌘V' : 'Ctrl+V'}
              </kbd>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenFilePicker}
            className="group rounded-xl p-4 border text-left transition-all cursor-pointer hover:border-[#10B981]/60"
            style={{
              backgroundColor: 'var(--surface-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="w-8 h-8 rounded-lg bg-[#10B981]/12 text-[#10B981] flex items-center justify-center mb-3">
              <Upload className="w-4 h-4" />
            </div>
            <div className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Drop Image
            </div>
            <div className="text-[11px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
              PNG, JPG, WebP
            </div>
          </button>
        </div>

        {/* Instant Interactive Sample Button */}
        <div className="pt-1">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
            style={{
              backgroundColor: 'var(--surface-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F43F5E]" />
            <span>Try Sample UI Screenshot</span>
          </button>
        </div>
      </div>
    </div>
  );
}
