import { Camera, ClipboardPaste, Clock, Sparkles, Trash2, Upload } from 'lucide-react';
import type { RecentCapture } from '@shared/types';

interface EmptyStateProps {
  hotkeyLabel: string;
  recentCaptures: RecentCapture[];
  onCapture: () => void;
  onPaste: () => void;
  onOpenFilePicker: () => void;
  onLoadSample: () => void;
  onOpenRecent: (filePath: string) => void;
  onDeleteRecent: (filePath: string) => void;
}

export function EmptyState({
  hotkeyLabel,
  recentCaptures,
  onCapture,
  onPaste,
  onOpenFilePicker,
  onLoadSample,
  onOpenRecent,
  onDeleteRecent,
}: EmptyStateProps) {
  const isMac = window.pinsnap?.platform === 'darwin';

  return (
    <div className="flex-1 h-full studio-dot-grid flex items-center justify-center p-8">
      <div className="w-full max-w-[560px] text-center space-y-7">
        {/* Crisp Brand Hero */}
        <div className="flex flex-col items-center gap-3.5">
          <div className="w-16 h-16 rounded-2xl bg-[#141724] border border-white/10 shadow-xl flex items-center justify-center">
            <div className="w-9 h-9 rounded-full bg-[#F43F5E] ring-2 ring-white flex items-center justify-center text-white font-bold text-[16px] shadow-md">
              1
            </div>
          </div>
          <div className="space-y-1.5">
            <h1
              className="text-[22px] font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Annotate a screenshot for AI
            </h1>
            <p className="text-[13.5px] max-w-[400px] mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Pick a screenshot below, click to drop numbered pins with your notes, and copy a ready-to-paste prompt.
            </p>
          </div>
        </div>

        {/* 3 Clear Start Actions */}
        <div className="grid grid-cols-3 gap-3.5">
          <button
            type="button"
            onClick={onCapture}
            className="group rounded-xl p-4 border text-left transition-all cursor-pointer hover:border-[#F43F5E]/70 hover:-translate-y-0.5 shadow-xs"
            style={{
              backgroundColor: 'var(--surface-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="w-9 h-9 rounded-lg bg-[#F43F5E]/12 text-[#F43F5E] flex items-center justify-center mb-3">
              <Camera className="w-4.5 h-4.5" />
            </div>
            <div className="text-[13.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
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
            className="group rounded-xl p-4 border text-left transition-all cursor-pointer hover:border-[#6366F1]/70 hover:-translate-y-0.5 shadow-xs"
            style={{
              backgroundColor: 'var(--surface-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="w-9 h-9 rounded-lg bg-[#6366F1]/12 text-[#6366F1] flex items-center justify-center mb-3">
              <ClipboardPaste className="w-4.5 h-4.5" />
            </div>
            <div className="text-[13.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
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
            className="group rounded-xl p-4 border text-left transition-all cursor-pointer hover:border-[#10B981]/70 hover:-translate-y-0.5 shadow-xs"
            style={{
              backgroundColor: 'var(--surface-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="w-9 h-9 rounded-lg bg-[#10B981]/12 text-[#10B981] flex items-center justify-center mb-3">
              <Upload className="w-4.5 h-4.5" />
            </div>
            <div className="text-[13.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Open Image
            </div>
            <div className="text-[11.5px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
              Or drag &amp; drop PNG
            </div>
          </button>
        </div>

        {/* Simple 3-step visual flow hint + Sample button */}
        <div className="space-y-4 pt-1">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/8"
            style={{
              backgroundColor: 'var(--surface-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F43F5E]" />
            <span>Try with a Sample Screenshot</span>
          </button>

          <div
            className="flex items-center justify-center gap-5 text-[11.5px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <span>1. Pick screenshot</span>
            <span>·</span>
            <span>2. Drop numbered pins</span>
            <span>·</span>
            <span>3. Copy AI prompt</span>
          </div>
        </div>

        {/* Calm Recent Captures Strip (only shown when saved exports exist) */}
        {recentCaptures.length > 0 && (
          <div className="pt-2 space-y-2.5 text-left">
            <div
              className="flex items-center justify-center gap-1.5 text-[11.5px] font-medium"
              style={{ color: 'var(--text-muted)' }}
            >
              <Clock className="w-3 h-3" />
              <span>Recent Captures</span>
            </div>
            <div className="flex items-center justify-center gap-2.5">
              {recentCaptures.map((item) => (
                <div
                  key={item.filePath}
                  className="group relative w-[96px] h-[64px] rounded-lg overflow-hidden border transition-all hover:border-[#F43F5E] hover:-translate-y-0.5 shadow-xs"
                  style={{
                    backgroundColor: 'var(--surface-panel)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onOpenRecent(item.filePath)}
                    title={`Open ${item.fileName}`}
                    className="w-full h-full block cursor-pointer"
                  >
                    <img
                      src={item.previewDataUrl}
                      alt={item.fileName}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteRecent(item.filePath);
                    }}
                    title="Delete saved screenshot"
                    className="absolute top-1 right-1 w-5 h-5 rounded-md bg-black/75 hover:bg-rose-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
