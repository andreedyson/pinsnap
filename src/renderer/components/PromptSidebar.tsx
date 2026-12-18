import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import { getNumberedItems } from '@shared/pins';
import { buildStructuredPrompt, getRegionLabel } from '@shared/prompt';
import { PROMPT_PRESETS, type Annotation, type PromptFormat } from '@shared/types';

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
  { id: 'agent', label: 'Agent' },
  { id: 'bullets', label: 'Bullets' },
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
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const inputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const dirtyInFocusRef = useRef(false);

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
      className="w-[300px] shrink-0 h-full flex flex-col border-l select-none"
      style={{
        backgroundColor: 'var(--surface-panel)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Clean Header */}
      <div
        className="px-4 py-3.5 border-b space-y-2.5 shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between">
          <h2
            className="text-[13px] font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Pin Notes
          </h2>
          <span
            className="text-[11px] font-medium tabular-nums px-2 py-0.5 rounded-full"
            style={{
              backgroundColor: 'var(--surface-canvas)',
              color: 'var(--text-muted)',
            }}
          >
            {numberedItems.length} {numberedItems.length === 1 ? 'pin' : 'pins'}
          </span>
        </div>

        <input
          type="text"
          value={instruction}
          onChange={(e) => onInstructionChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          placeholder="Overall goal (optional)…"
          className="w-full h-8 px-2.5 rounded-lg text-[12.5px] border outline-none transition-colors select-text focus:border-[#F43F5E]/60"
          style={{
            backgroundColor: 'var(--surface-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />

        {/* Balanced 2x2 Quick Prompt Presets */}
        <div className="grid grid-cols-2 gap-1.5">
          {PROMPT_PRESETS.map((preset) => {
            const active = instruction.trim() === preset.instruction;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onInstructionChange(active ? '' : preset.instruction)}
                className="h-7 px-2 rounded-lg text-[11.5px] font-medium whitespace-nowrap border transition-colors cursor-pointer text-center hover:bg-black/4 dark:hover:bg-white/6"
                style={{
                  backgroundColor: active ? '#F43F5E18' : 'var(--surface-canvas)',
                  borderColor: active ? '#F43F5E' : 'var(--border-subtle)',
                  color: active ? '#F43F5E' : 'var(--text-secondary)',
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Numbered Pin Notes List */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2">
        {numberedItems.length === 0 ? (
          <div className="h-full flex flex-col justify-center px-1.5 py-6">
            <div className="space-y-4">
              <div className="space-y-1">
                <p
                  className="text-[13px] font-semibold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Ready to annotate
                </p>
                <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Mark up the screenshot and turn your feedback into a clean prompt.
                </p>
              </div>

              <ol className="space-y-2.5">
                <li className="flex items-start gap-2.5">
                  <span
                    className="w-5 h-5 mt-0.5 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0 text-white"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    1
                  </span>
                  <div className="text-[12px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                      Click anywhere
                    </span>{' '}
                    to drop a numbered pin and describe what should change.
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <span
                    className="w-5 h-5 mt-0.5 rounded-full text-[11px] font-semibold tabular-nums flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: 'var(--surface-canvas)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    2
                  </span>
                  <div className="text-[12px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    Use the dock below for{' '}
                    <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                      Box, Arrow, or Redact
                    </span>
                    . Select and press{' '}
                    <kbd
                      className="px-1 py-px rounded text-[10px] font-mono border"
                      style={{
                        backgroundColor: 'var(--surface-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      Del
                    </kbd>{' '}
                    to remove.
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <span
                    className="w-5 h-5 mt-0.5 rounded-full text-[11px] font-semibold tabular-nums flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: 'var(--surface-canvas)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    3
                  </span>
                  <div className="text-[12px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    Press{' '}
                    <kbd
                      className="px-1 py-px rounded text-[10px] font-mono border"
                      style={{
                        backgroundColor: 'var(--surface-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {isMac ? '⌘↵' : 'Ctrl+↵'}
                    </kbd>{' '}
                    to copy the prompt and paste it into your AI assistant.
                  </div>
                </li>
              </ol>
            </div>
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
                className="group rounded-xl p-3 border transition-colors"
                style={{
                  backgroundColor: isHighlighted ? 'var(--surface-hover)' : 'var(--surface-canvas)',
                  borderColor: isHighlighted ? item.color : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-5 h-5 rounded-full text-white text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0"
                      style={{ backgroundColor: item.color }}
                    >
                      {item.number}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {region}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteAnnotation(item.id);
                    }}
                    title="Delete pin (Del)"
                    className={`w-6 h-6 rounded-md flex items-center justify-center hover:text-rose-500 transition-opacity cursor-pointer ${
                      isHighlighted ? 'opacity-70 hover:opacity-100' : 'opacity-0 group-hover:opacity-70 hover:opacity-100'
                    }`}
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
                  onFocus={() => {
                    dirtyInFocusRef.current = false;
                    onSelectChange(item.id);
                  }}
                  onChange={(e) => {
                    dirtyInFocusRef.current = true;
                    onUpdateNote(item.id, e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      e.currentTarget.blur();
                      return;
                    }
                    if (
                      (e.key === 'Backspace' || e.key === 'Delete') &&
                      !e.repeat &&
                      !e.metaKey &&
                      !e.ctrlKey &&
                      !e.altKey &&
                      e.currentTarget.value === '' &&
                      (e.key === 'Delete' || !dirtyInFocusRef.current)
                    ) {
                      e.preventDefault();
                      onDeleteAnnotation(item.id);
                    }
                  }}
                  placeholder={`What should change at #${item.number}?`}
                  className="w-full resize-none bg-transparent text-[13px] leading-snug outline-none select-text placeholder:opacity-45"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>
            );
          })
        )}
      </div>

      {/* Collapsible Prompt Preview + Format Options (tucked away until needed) */}
      <div
        className="border-t shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between px-4 py-2.5">
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="flex items-center gap-1 text-[12px] font-medium cursor-pointer"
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
            className="flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer"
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
                <span>Copy prompt</span>
              </>
            )}
          </button>
        </div>

        {previewOpen && (
          <div className="px-4 pb-3 space-y-2">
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
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <pre
              className="text-[11px] font-mono leading-relaxed p-2.5 rounded-lg border max-h-[120px] overflow-y-auto whitespace-pre-wrap break-words select-text"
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

      {/* Bottom Sticky Export Footer */}
      <div
        className="p-3.5 border-t space-y-2 shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          disabled={!hasImage || isExporting}
          onClick={onCopyPromptAndSave}
          title="Saves the annotated PNG to ~/Pictures/PinSnap and copies the structured prompt + file path"
          className="w-full h-10 px-3.5 rounded-xl text-[13px] font-semibold text-white flex items-center justify-between transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default hover:brightness-105"
          style={{
            backgroundColor: 'var(--accent-primary)',
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.22), 0 4px 12px rgba(244, 63, 94, 0.22)',
          }}
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Prompt for AI</span>
          </span>
          <kbd className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-black/20 border border-white/15 text-white/95">
            {isMac ? '⌘↵' : 'Ctrl+↵'}
          </kbd>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!hasImage || isExporting}
            onClick={onCopyImage}
            className="h-8 px-2.5 rounded-lg text-[12px] font-medium whitespace-nowrap border flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/8"
            style={{
              backgroundColor: 'var(--surface-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Copy Image</span>
          </button>

          <button
            type="button"
            disabled={!hasImage || isExporting}
            onClick={onSaveDialog}
            className="h-8 px-2.5 rounded-lg text-[12px] font-medium whitespace-nowrap border flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default hover:bg-black/5 dark:hover:bg-white/8"
            style={{
              backgroundColor: 'var(--surface-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save PNG</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
