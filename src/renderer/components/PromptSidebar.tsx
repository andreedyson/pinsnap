import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Image as ImageIcon,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getNumberedItems } from '@shared/pins';
import { buildStructuredPrompt, getRegionLabel } from '@shared/prompt';
import type { Annotation, PromptFormat } from '@shared/types';

interface PromptSidebarProps {
  annotations: Annotation[];
  instruction: string;
  onInstructionChange: (val: string) => void;
  format: PromptFormat;
  onFormatChange: (fmt: PromptFormat) => void;
  hoveredId: string | null;
  selectedId: string | null;
  focusRequestId: string | null;
  onHoverChange: (id: string | null) => void;
  onSelectChange: (id: string | null) => void;
  onUpdateNote: (id: string, note: string) => void;
  onDeleteAnnotation: (id: string) => void;
  hasImage: boolean;
  isExporting: boolean;
  onCopyImage: () => void;
  onCopyPromptAndSave: () => void;
  onSaveDialog: () => void;
  onCopyPromptOnly: (promptText: string) => void;
}

const FORMAT_OPTIONS: { id: PromptFormat; label: string }[] = [
  { id: 'agent', label: 'Agent Prompt' },
  { id: 'bullets', label: 'Bullet List' },
  { id: 'compact', label: 'Compact' },
];

export function PromptSidebar({
  annotations,
  instruction,
  onInstructionChange,
  format,
  onFormatChange,
  hoveredId,
  selectedId,
  focusRequestId,
  onHoverChange,
  onSelectChange,
  onUpdateNote,
  onDeleteAnnotation,
  hasImage,
  isExporting,
  onCopyImage,
  onCopyPromptAndSave,
  onSaveDialog,
  onCopyPromptOnly,
}: PromptSidebarProps) {
  const [previewOpen, setPreviewOpen] = useState(true);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const inputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const numberedItems = getNumberedItems(annotations);
  const isMac = window.pinsnap?.platform === 'darwin';

  useEffect(() => {
    if (!focusRequestId) return;
    const el = inputRefs.current[focusRequestId];
    if (el) {
      el.focus();
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [focusRequestId]);

  const previewPrompt = buildStructuredPrompt({
    annotations,
    format,
    instruction,
    imagePath: '~/Pictures/PinSnap/pinsnap-….png',
  });

  const handleCopyPreview = () => {
    const plain = buildStructuredPrompt({ annotations, format, instruction });
    onCopyPromptOnly(plain);
    setCopiedPreview(true);
    setTimeout(() => setCopiedPreview(false), 1600);
  };

  return (
    <aside
      className="w-[320px] shrink-0 h-full flex flex-col border-l select-none"
      style={{
        backgroundColor: 'var(--surface-panel)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Header: Context + Format Selector */}
      <div
        className="p-3.5 border-b space-y-2.5 shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#F43F5E]" />
            <h2
              className="text-[12px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-secondary)' }}
            >
              AI Prompt Composer
            </h2>
          </div>
          <span
            className="text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: 'var(--surface-canvas)',
              color: 'var(--text-muted)',
            }}
          >
            {numberedItems.length} {numberedItems.length === 1 ? 'pin' : 'pins'}
          </span>
        </div>

        {/* Overall 1-line instruction */}
        <input
          type="text"
          value={instruction}
          onChange={(e) => onInstructionChange(e.target.value)}
          placeholder="Overall goal (e.g. Polish spacing & hierarchy)…"
          className="w-full h-8 px-2.5 rounded-md text-[12.5px] border outline-none transition-colors select-text"
          style={{
            backgroundColor: 'var(--surface-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />

        {/* Format Segmented Control */}
        <div
          className="grid grid-cols-3 p-0.5 rounded-md border"
          style={{
            backgroundColor: 'var(--surface-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {FORMAT_OPTIONS.map((opt) => {
            const active = format === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onFormatChange(opt.id)}
                className="h-6 rounded text-[11px] font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--surface-elevated)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Numbered Pin Notes List */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2">
        {numberedItems.length === 0 ? (
          <div className="py-10 px-3 text-center">
            <p className="text-[12.5px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              Click anywhere on the screenshot to drop Pin #1
            </p>
            <p className="text-[11.5px] mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Each pin syncs here so you can write quick UI fixes in English or Bahasa Indonesia.
            </p>
          </div>
        ) : (
          numberedItems.map((item) => {
            const isHighlighted = hoveredId === item.id || selectedId === item.id;
            const region = getRegionLabel(item.x, item.y);

            return (
              <div
                key={item.id}
                onMouseEnter={() => onHoverChange(item.id)}
                onMouseLeave={() => onHoverChange(null)}
                onClick={() => onSelectChange(item.id)}
                className="rounded-lg p-2.5 border transition-colors"
                style={{
                  backgroundColor: isHighlighted ? 'var(--surface-hover)' : 'var(--surface-canvas)',
                  borderColor: isHighlighted ? item.color : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-5 h-5 rounded-full text-white text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0"
                      style={{ backgroundColor: item.color }}
                    >
                      {item.number}
                    </span>
                    <span
                      className="text-[11px] font-medium px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor: 'var(--surface-panel)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {region}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteAnnotation(item.id);
                    }}
                    title="Delete pin"
                    className="w-6 h-6 rounded flex items-center justify-center opacity-60 hover:opacity-100 hover:text-rose-500 transition-colors cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <textarea
                  ref={(el) => {
                    inputRefs.current[item.id] = el;
                  }}
                  rows={2}
                  value={item.note}
                  onChange={(e) => onUpdateNote(item.id, e.target.value)}
                  placeholder={`Describe change for Pin #${item.number}…`}
                  className="w-full resize-none bg-transparent text-[12.5px] leading-snug outline-none select-text placeholder:opacity-50"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>
            );
          })
        )}
      </div>

      {/* Collapsible Live Prompt Preview */}
      <div
        className="border-t shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between px-3.5 py-2">
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="flex items-center gap-1 text-[11.5px] font-semibold cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            {previewOpen ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
            <span>Prompt Preview</span>
          </button>
          <button
            type="button"
            onClick={handleCopyPreview}
            title="Copy prompt text only"
            className="flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            {copiedPreview ? (
              <>
                <Check className="w-3 h-3 text-emerald-500" />
                <span className="text-emerald-500">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy Text</span>
              </>
            )}
          </button>
        </div>

        {previewOpen && (
          <div className="px-3.5 pb-2.5">
            <pre
              className="text-[11px] font-mono leading-relaxed p-2.5 rounded-md border max-h-[124px] overflow-y-auto whitespace-pre-wrap break-words select-text"
              style={{
                backgroundColor: 'var(--surface-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {previewPrompt}
            </pre>
          </div>
        )}
      </div>

      {/* Bottom Sticky Export Actions */}
      <div
        className="p-3 border-t space-y-2 shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          disabled={!hasImage || isExporting}
          onClick={onCopyPromptAndSave}
          className="w-full h-9 px-3 rounded-lg text-[12.5px] font-semibold text-white flex items-center justify-between transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default shadow-xs"
          style={{
            backgroundColor: 'var(--accent-primary)',
          }}
        >
          <span className="flex items-center gap-1.5">
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Prompt + Saved Path</span>
          </span>
          <kbd className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-white/18 text-white/95">
            {isMac ? '⌘↵' : 'Ctrl+↵'}
          </kbd>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!hasImage || isExporting}
            onClick={onCopyImage}
            className="h-8 px-2.5 rounded-lg text-[12px] font-medium border flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/5"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Copy Image</span>
          </button>

          <button
            type="button"
            disabled={!hasImage || isExporting}
            onClick={onSaveDialog}
            className="h-8 px-2.5 rounded-lg text-[12px] font-medium border flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/5"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save PNG…</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
