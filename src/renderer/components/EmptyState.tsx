import {
  ArrowUpRight,
  Camera,
  ClipboardPaste,
  Clock,
  FolderOpen,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { HistoryItem } from '@shared/types';

interface EmptyStateProps {
  hotkeyLabel: string;
  historyItems: HistoryItem[];
  keepHistory: boolean;
  onCapture: () => void;
  onPaste: () => void;
  onOpenFilePicker: () => void;
  onLoadSample: () => void;
  onOpenHistory: (id: string) => void;
  onDeleteHistory: (id: string) => void;
}

function formatRelativeTime(mtimeMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - mtimeMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays}d ago`;
}

export function EmptyState({
  hotkeyLabel,
  historyItems,
  keepHistory,
  onCapture,
  onPaste,
  onOpenFilePicker,
  onLoadSample,
  onOpenHistory,
  onDeleteHistory,
}: EmptyStateProps) {
  const [showAll, setShowAll] = useState(false);
  const visibleItems = showAll ? historyItems : historyItems.slice(0, 4);
  const isMac = window.pinsnap?.platform === 'darwin';

  return (
    <div
      className="flex-1 h-full overflow-y-auto select-none"
      style={{ backgroundColor: 'var(--surface-canvas)' }}
    >
      <div className="w-[min(calc(100%-64px),1000px)] mx-auto flex flex-col min-h-full justify-center py-6">
        {/* Asymmetric Two-Column Hero */}
        <div className="grid grid-cols-[minmax(280px,38%)_minmax(0,57%)] justify-between items-center gap-8 min-h-[400px] py-4">
          {/* Left: Headline + Action Stack */}
          <div className="flex flex-col">
            <h1
              className="text-[34px] font-semibold tracking-[-0.04em] leading-[1.1]"
              style={{ color: 'var(--text-primary)' }}
            >
              Turn screenshots
              <br />
              into AI prompts
            </h1>
            <p
              className="text-[14.5px] leading-[1.55] mt-3.5 mb-6 max-w-[340px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              Pin your notes to a screenshot, then copy the prompt into your AI assistant.
            </p>

            {/* Primary CTA: Capture Screen */}
            <button
              type="button"
              onClick={onCapture}
              className="w-full h-[44px] px-3.5 rounded-[10px] text-[13.5px] font-semibold text-white flex items-center gap-3 transition-colors cursor-pointer bg-[#F43F5E] hover:bg-[#E11D48]"
              style={{
                boxShadow:
                  'inset 0 1px 0 rgba(255,255,255,0.22), 0 4px 12px rgba(244, 63, 94, 0.22)',
              }}
            >
              <Camera className="w-4 h-4 shrink-0" strokeWidth={2} />
              <span>Capture Screen</span>
              <kbd className="ml-auto text-[11.5px] font-mono px-1.5 py-0.5 rounded-[5px] bg-black/20 border border-white/20 text-white tracking-wider">
                {hotkeyLabel}
              </kbd>
            </button>

            {/* Secondary: Paste Clipboard */}
            <button
              type="button"
              onClick={onPaste}
              className="w-full h-[44px] px-3.5 mt-2.5 rounded-[10px] text-[13.5px] font-medium border flex items-center gap-3 transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/6"
              style={{
                backgroundColor: 'var(--surface-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <ClipboardPaste
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--text-secondary)' }}
              />
              <span>Paste Clipboard</span>
              <kbd
                className="ml-auto text-[11.5px] font-mono px-1.5 py-0.5 rounded-[5px] border"
                style={{
                  backgroundColor: 'var(--surface-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {isMac ? '⌘V' : 'Ctrl+V'}
              </kbd>
            </button>

            {/* Secondary: Open / Drop Image */}
            <button
              type="button"
              onClick={onOpenFilePicker}
              className="w-full h-[44px] px-3.5 mt-2.5 rounded-[10px] text-[13.5px] font-medium border flex items-center gap-3 transition-colors cursor-pointer hover:bg-black/5 dark:hover:bg-white/6"
              style={{
                backgroundColor: 'var(--surface-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <FolderOpen
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--text-secondary)' }}
              />
              <span>Open Image</span>
              <span className="ml-auto text-[12px]" style={{ color: 'var(--text-muted)' }}>
                or drop it here
              </span>
            </button>

            {/* Subtle Sample Link */}
            <button
              type="button"
              onClick={onLoadSample}
              className="self-center mt-4.5 inline-flex items-center gap-1 text-[13px] font-medium transition-colors cursor-pointer hover:underline"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span>Try Sample Screenshot</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Right: Studio Visual Stage (Scoped dot-grid + Mini Annotated Preview) */}
          <div className="relative aspect-[570/380] isolate">
            {/* Scoped dot-grid + warm radial halo */}
            <div
              className="absolute -inset-[6%] -z-10 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(var(--dot-grid) 1px, transparent 1.3px), radial-gradient(ellipse at center, rgba(239, 152, 102, 0.11), transparent 72%)',
                backgroundSize: '16px 16px, 100% 100%',
                backgroundPosition: 'center',
                maskImage: 'radial-gradient(ellipse at center, black 48%, transparent 74%)',
                WebkitMaskImage: 'radial-gradient(ellipse at center, black 48%, transparent 74%)',
              }}
            />

            {/* Elevated Mini Screenshot Preview */}
            <div
              onClick={onLoadSample}
              title="Click to try annotating a sample screenshot"
              className="absolute w-[82%] left-[5%] top-[8%] rounded-xl overflow-hidden cursor-pointer transition-transform duration-200 hover:-translate-y-0.5"
              style={{
                boxShadow:
                  '0 18px 40px rgba(0, 0, 0, 0.26), 0 0 0 1px rgba(148, 163, 184, 0.22)',
              }}
            >
              <svg
                viewBox="0 0 480 270"
                className="w-full h-auto block"
                role="img"
                aria-label="Example website screenshot with Pin 1"
              >
                <rect width="480" height="270" fill="#ffe3bd" />
                <circle cx="367" cy="119" r="47" fill="#fff6d8" />
                <path
                  fill="#ecad81"
                  d="M0 186L85 167 119 176 171 143 205 152 257 108 270 115 299 88 343 138 379 124 402 105 415 110 455 68 480 89V230H0"
                />
                <path
                  fill="#fff1d6"
                  d="M225 135L257 108 270 115 299 88 328 121 302 106 296 114 286 111 266 130 255 118ZM419 106L455 68 480 89 457 81 449 92 445 87Z"
                />
                <path
                  fill="#bf795f"
                  d="M0 210L117 179 171 192 246 150 273 154 326 124 380 163 480 99V270H0"
                />
                <path
                  fill="#527773"
                  d="M0 196Q100 214 156 187T260 176L326 193 480 137V270H0"
                />
                <path fill="#91b2a0" d="M102 202H480V270H0Z" />
                <path
                  fill="#ffe3b0"
                  d="M199 207H398L310 211 357 214 248 219 327 221 198 232 285 222 223 219 304 213Z"
                />
                <g fill="#234847">
                  <path d="M0 169L210 224 87 234 160 245 240 270H0ZM480 152L328 200 437 209 353 230 287 270H480Z" />
                  <defs>
                    <path
                      id="pinsnap-fir"
                      d="M0 0L-6 23H-3L-10 39H-6L-14 57H14L6 39H10L3 23H6Z"
                    />
                  </defs>
                  <use href="#pinsnap-fir" x="15" y="126" />
                  <use href="#pinsnap-fir" x="44" y="151" />
                  <use href="#pinsnap-fir" x="66" y="154" />
                  <use href="#pinsnap-fir" x="94" y="167" />
                  <use href="#pinsnap-fir" x="121" y="174" />
                  <use href="#pinsnap-fir" x="403" y="143" />
                  <use href="#pinsnap-fir" x="428" y="125" />
                  <use href="#pinsnap-fir" x="451" y="109" />
                  <use href="#pinsnap-fir" x="473" y="99" />
                </g>
                <path
                  stroke="#243c35"
                  fill="none"
                  strokeWidth="2"
                  d="M32 34l7-13 7 13H32l10-8 4-6 8 14H44"
                />
                <g fill="#213934" fontFamily="-apple-system, BlinkMacSystemFont, sans-serif">
                  <text x="60" y="33" fontSize="14" fontWeight="700">
                    Roam
                  </text>
                  <text x="276" y="32" fontSize="10">
                    Trails · Guides · About · Sign in
                  </text>
                  <text x="31" y="91" fontFamily="Georgia, serif" fontSize="38" letterSpacing="-1.4">
                    Find your
                  </text>
                  <text x="31" y="128" fontFamily="Georgia, serif" fontSize="38" letterSpacing="-1.4">
                    next escape.
                  </text>
                  <rect x="33" y="146" width="116" height="32" rx="16" />
                  <text x="48" y="166" fontSize="11" fill="#FFFFFF" fontWeight="500">
                    Explore trails →
                  </text>
                </g>
              </svg>
            </div>

            {/* Numbered Pin #1 over the CTA button */}
            <span
              className="absolute top-[52%] left-[31%] -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#F43F5E] text-white text-[13px] font-bold flex items-center justify-center ring-2 ring-white pointer-events-none"
              style={{
                boxShadow:
                  '0 3px 10px rgba(0,0,0,0.35), 0 0 0 6px rgba(244, 63, 94, 0.22)',
              }}
            >
              1
            </span>

            {/* Overlapping Generated Prompt Card */}
            <div
              className="absolute right-[3%] bottom-[6%] w-[68%] rounded-xl px-3.5 py-3 border pointer-events-none"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-strong)',
                boxShadow: '0 16px 36px rgba(0, 0, 0, 0.28), 0 3px 8px rgba(0, 0, 0, 0.12)',
              }}
            >
              <div
                className="flex items-center gap-1.5 text-[11px] font-medium mb-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Terminal className="w-3.5 h-3.5 text-[#F43F5E]" />
                <span>Generated prompt</span>
              </div>
              <div className="flex items-center gap-2 text-[12.5px]">
                <span className="w-5 h-5 rounded-full bg-[#F43F5E] text-white text-[10.5px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="truncate" style={{ color: 'var(--text-primary)' }}>
                  Rename &ldquo;Explore trails&rdquo; to &ldquo;Find a trail&rdquo;.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Recent Captures Gallery Shelf */}
        <section
          className="border-t pt-6 pb-2 mt-2"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
            <h2
              className="text-[14.5px] font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Recent Captures
            </h2>
            {historyItems.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="ml-auto text-[12.5px] font-medium cursor-pointer hover:underline"
                style={{ color: 'var(--text-secondary)' }}
              >
                {showAll ? 'Show fewer' : `Show all ${historyItems.length}`}
              </button>
            )}
          </div>

          {historyItems.length === 0 ? (
            <div
              className="py-8 text-center text-[13px] rounded-xl border border-dashed"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              {keepHistory
                ? 'Your captures will appear here.'
                : 'Capture history is turned off in Settings.'}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-4">
              {visibleItems.map((item) => (
                <article key={item.id} className="group relative min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenHistory(item.id)}
                    className="w-full text-left cursor-pointer block"
                  >
                    <div
                      className="aspect-video rounded-[10px] overflow-hidden mb-2.5 border transition-colors group-hover:border-[#F43F5E]"
                      style={{
                        backgroundColor: 'var(--surface-panel)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <img
                        src={item.previewDataUrl}
                        alt=""
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                    </div>
                    <div
                      className="text-[12.5px] font-medium truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.title}
                    </div>
                    <div className="text-[11.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {formatRelativeTime(item.createdMs)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteHistory(item.id);
                    }}
                    title="Delete capture"
                    aria-label={`Delete ${item.title}`}
                    className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-[#10131B]/85 hover:bg-[#BE123C] text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
