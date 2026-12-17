import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { ToastPayload } from '@shared/types';

export function ScreenshotToast() {
  const [payload, setPayload] = useState<ToastPayload | null>(null);

  useEffect(() => {
    const off = window.pinsnap?.onToastPayload((data) => {
      setPayload(data);
    });
    return () => off?.();
  }, []);

  if (!payload) return null;

  return (
    <div className="w-full h-full p-2 flex items-center justify-center bg-transparent">
      <div className="w-full h-full rounded-xl bg-[#14171F]/95 border border-white/12 shadow-2xl p-2.5 flex items-center gap-3 text-white backdrop-blur-md">
        <img
          src={payload.previewDataUrl}
          alt={payload.fileName}
          className="w-16 h-14 rounded-lg object-cover border border-white/10 shrink-0 bg-black/30"
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[12px] font-semibold truncate">New screenshot</span>
            <button
              type="button"
              onClick={() => void window.pinsnap?.dismissToast()}
              className="w-5 h-5 rounded flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-white/60 truncate mt-0.5">{payload.fileName}</p>

          <div className="flex items-center gap-1.5 mt-2">
            <button
              type="button"
              onClick={() => void window.pinsnap?.annotateToastFile(payload.filePath)}
              className="h-6 px-2.5 rounded-md bg-[#F43F5E] hover:bg-[#E11D48] text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              <span>Annotate</span>
            </button>
            <button
              type="button"
              onClick={() => void window.pinsnap?.dismissToast()}
              className="h-6 px-2 rounded-md bg-white/8 hover:bg-white/14 text-[11px] font-medium text-white/80 cursor-pointer transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
