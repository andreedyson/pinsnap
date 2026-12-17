import { useEffect, useRef, useState } from 'react';
import { Check, Copy, EyeOff, Loader2, PenLine, ScanText, ShieldAlert, Trash2 } from 'lucide-react';
import type { BlurAnnotation, ImageDocument } from '@shared/types';
import { buildHistorySave } from '../lib/captureHistory';
import { burnRedactions } from '../lib/imageTransforms';
import { scanForSecrets } from '../lib/secretScan';

const AUTO_DISMISS_MS = 10_000;

type ScanState = 'running' | 'done' | 'failed' | 'off';

/** Small floating bar shown after a hotkey capture: copy, annotate or discard without the editor. */
export function QuickBar() {
  const [doc, setDoc] = useState<ImageDocument | null>(null);
  const [redactions, setRedactions] = useState<BlurAnnotation[]>([]);
  const [scan, setScan] = useState<ScanState>('running');
  const [done, setDone] = useState<'image' | 'text' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hovered, setHovered] = useState(false);

  const started = useRef(false);
  const retired = useRef(false);
  const historyId = useRef<Promise<string | null>>(Promise.resolve(null));

  const close = async (restoreFocus: boolean) => {
    await historyId.current;
    await window.pinsnap?.quickCaptureClose(restoreFocus);
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      const api = window.pinsnap!;
      const [captured, settings] = await Promise.all([api.quickCaptureGet(), api.getSettings()]);
      if (!captured) return void api.quickCaptureClose(false);
      setDoc(captured);

      let found: BlurAnnotation[] = [];
      let state: ScanState = 'off';
      if (settings.autoRedact) {
        try {
          found = await scanForSecrets(captured);
          state = 'done';
        } catch {
          state = 'failed';
        }
      }
      // An image that could not be checked is never written to history.
      if (settings.keepHistory && state !== 'failed') {
        historyId.current = buildHistorySave(captured, found, '')
          .then((save) => api.historyCreate(save))
          .catch(() => null);
      }
      setRedactions(found);
      setScan(state);
      if (retired.current) void close(false);
    })();
  }, []);

  useEffect(
    () =>
      window.pinsnap?.onQuickRetire(() => {
        retired.current = true;
        if (scan !== 'running') void close(false);
      }),
    [scan],
  );

  useEffect(() => {
    if (scan === 'running' || hovered || busy || done) return;
    const timer = setTimeout(() => void close(false), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [scan, hovered, busy, done]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const finish = (kind: 'image' | 'text') => {
    setDone(kind);
    setTimeout(() => void close(true), 650);
  };

  const copyImage = () =>
    run(async () => {
      const safe = await burnRedactions(doc!, redactions, true);
      const res = await window.pinsnap!.copyImageDataUrl(safe.dataUrl);
      if (!res.ok) throw new Error('Could not copy the image');
      finish('image');
    });

  const copyText = () =>
    run(async () => {
      const safe = await burnRedactions(doc!, redactions);
      const res = await window.pinsnap!.extractTextOcr(safe.dataUrl);
      if (!res.ok) throw new Error(res.error ?? 'Could not read text');
      if (!res.text) throw new Error('No text found');
      finish('text');
    });

  const annotate = () =>
    run(async () => {
      await window.pinsnap!.quickCaptureAnnotate({
        annotations: redactions,
        historyId: await historyId.current,
        scanned: scan === 'done' || scan === 'off',
      });
    });

  const discard = () =>
    run(async () => {
      const id = await historyId.current;
      if (id) await window.pinsnap!.historyDelete(id);
      await window.pinsnap!.quickCaptureClose(true);
    });

  const disabled = !doc || scan === 'running' || busy || done !== null;
  const button =
    'h-7 rounded-md text-[11.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-default outline-none focus-visible:ring-2 focus-visible:ring-white/60';

  let status = { icon: <Check className="w-3.5 h-3.5 text-emerald-400" />, text: 'No secrets found' };
  if (error) {
    status = { icon: <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />, text: error };
  } else if (scan === 'running') {
    status = {
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin text-white/60" />,
      text: 'Checking for secrets…',
    };
  } else if (scan === 'failed') {
    status = {
      icon: <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />,
      text: 'Not checked for secrets',
    };
  } else if (scan === 'off') {
    status = { icon: <Check className="w-3.5 h-3.5 text-emerald-400" />, text: 'Screenshot ready' };
  } else if (redactions.length > 0) {
    status = {
      icon: <EyeOff className="w-3.5 h-3.5 text-[#FB7185]" />,
      text: `${redactions.length} possible ${redactions.length === 1 ? 'secret' : 'secrets'} hidden`,
    };
  }

  return (
    <div
      className="w-full h-full p-2"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <div className="w-full h-full rounded-xl bg-[#14171F] border border-white/12 p-2.5 flex items-center gap-3 text-white">
        <button
          type="button"
          disabled={disabled}
          onClick={() => void annotate()}
          aria-label="Open in editor"
          className="relative w-24 h-full shrink-0 rounded-lg overflow-hidden bg-black/30 cursor-pointer disabled:cursor-default outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          {doc && (
            <span
              className="absolute inset-0 m-auto max-w-full max-h-full"
              style={{ aspectRatio: `${doc.width} / ${doc.height}` }}
            >
              <img src={doc.dataUrl} alt="" className="w-full h-full object-contain" />
              {redactions.map((r) => (
                <span
                  key={r.id}
                  className="absolute bg-[#1E293B]"
                  style={{
                    left: `${r.x * 100}%`,
                    top: `${r.y * 100}%`,
                    width: `${r.width * 100}%`,
                    height: `${r.height * 100}%`,
                  }}
                />
              ))}
            </span>
          )}
        </button>

        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-[11.5px] text-white/80" role="status">
            {status.icon}
            <span className="truncate" title={status.text}>
              {status.text}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => void copyImage()}
              className={`${button} ${done === 'image' ? 'bg-emerald-600 !opacity-100' : 'bg-[#F43F5E] hover:bg-[#E11D48]'}`}
            >
              {done === 'image' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {done === 'image' ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => void annotate()}
              className={`${button} bg-white/10 hover:bg-white/16`}
            >
              <PenLine className="w-3.5 h-3.5" />
              Annotate
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => void copyText()}
              className={`${button} ${done === 'text' ? 'bg-emerald-600 !opacity-100' : 'bg-white/10 hover:bg-white/16'}`}
            >
              {done === 'text' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <ScanText className="w-3.5 h-3.5" />
              )}
              {done === 'text' ? 'Copied' : 'Copy Text'}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => void discard()}
              className={`${button} bg-white/10 hover:bg-[#BE123C]`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Discard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
