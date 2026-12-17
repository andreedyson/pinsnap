import { useEffect, useState } from 'react';
import { FolderOpen, Trash2, X } from 'lucide-react';
import { formatBytes } from '@shared/retention';
import type { AppSettings, PromptFormat, StorageStats } from '@shared/types';

interface SettingsModalProps {
  settings: AppSettings;
  onSave: (patch: Partial<AppSettings>) => Promise<void>;
  onHistoryCleared: () => void;
  onClose: () => void;
}

const HOTKEY_PRESETS = [
  'Alt+Shift+2',
  'CommandOrControl+Shift+A',
  'Alt+Shift+S',
  'CommandOrControl+Shift+2',
];

export function SettingsModal({ settings, onSave, onHistoryCleared, onClose }: SettingsModalProps) {
  const [hotkey, setHotkey] = useState(settings.hotkey);
  const [watchScreenshots, setWatchScreenshots] = useState(settings.watchScreenshots);
  const [screenshotFolder, setScreenshotFolder] = useState(settings.screenshotFolder);
  const [saveFolder, setSaveFolder] = useState(settings.saveFolder);
  const [defaultPromptFormat, setDefaultPromptFormat] = useState<PromptFormat>(
    settings.defaultPromptFormat,
  );
  const [maxSavedExports, setMaxSavedExports] = useState<number>(settings.maxSavedExports ?? 30);
  const [openAtLogin, setOpenAtLogin] = useState<boolean>(settings.openAtLogin ?? false);
  const [recaptureHotkey, setRecaptureHotkey] = useState(settings.recaptureHotkey);
  const [autoRedact, setAutoRedact] = useState(settings.autoRedact);
  const [keepHistory, setKeepHistory] = useState(settings.keepHistory);
  const [historyCleared, setHistoryCleared] = useState(false);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
  const [clearingStorage, setClearingStorage] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void window.pinsnap?.getStorageStats().then(setStorageStats);
  }, []);

  const handleClearStorage = async () => {
    setClearingStorage(true);
    try {
      const res = await window.pinsnap?.clearSavedExports();
      if (res) setStorageStats(res.stats);
    } finally {
      setClearingStorage(false);
    }
  };

  const handleBrowse = async (target: 'watch' | 'save') => {
    const current = target === 'watch' ? screenshotFolder : saveFolder;
    const picked = await window.pinsnap?.selectFolder(current);
    if (!picked) return;
    if (target === 'watch') setScreenshotFolder(picked);
    else setSaveFolder(picked);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await onSave({
        hotkey: hotkey.trim() || 'CommandOrControl+Shift+2',
        watchScreenshots,
        screenshotFolder,
        saveFolder,
        defaultPromptFormat,
        maxSavedExports,
        openAtLogin,
        recaptureHotkey: recaptureHotkey.trim(),
        autoRedact,
        keepHistory,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] rounded-xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--surface-panel)',
          borderColor: 'var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-[13px] overflow-y-auto max-h-[calc(100vh-150px)]">
          {/* Global Capture Hotkey */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              Global Capture Shortcut
            </label>
            <input
              type="text"
              value={hotkey}
              onChange={(e) => setHotkey(e.target.value)}
              className="w-full h-8 px-2.5 rounded-md border text-[12.5px] font-mono outline-none select-text"
              style={{
                backgroundColor: 'var(--surface-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {HOTKEY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setHotkey(preset)}
                  className="text-[11px] font-mono px-2 py-0.5 rounded border cursor-pointer hover:border-[#F43F5E]/60"
                  style={{
                    backgroundColor:
                      hotkey === preset ? 'var(--surface-active)' : 'var(--surface-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {preset.replace('CommandOrControl', 'Cmd/Ctrl')}
                </button>
              ))}
            </div>
          </div>

          {/* Re-capture Hotkey */}
          <div className="space-y-1.5">
            <label
              htmlFor="recapture-hotkey"
              className="block text-[12px] font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              Re-capture Last Area Shortcut
            </label>
            <input
              id="recapture-hotkey"
              type="text"
              value={recaptureHotkey}
              onChange={(e) => setRecaptureHotkey(e.target.value)}
              className="w-full h-8 px-2.5 rounded-md border text-[12.5px] font-mono outline-none select-text"
              style={{
                backgroundColor: 'var(--surface-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div
            className="flex items-center justify-between gap-3 pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="text-[12.5px] font-medium" style={{ color: 'var(--text-primary)' }}>
                Hide secrets automatically
              </div>
              <div className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                Cover emails, API keys, passwords and card numbers in new images
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoRedact}
              aria-label="Hide secrets automatically"
              onClick={() => setAutoRedact((v) => !v)}
              className="w-10 h-5.5 rounded-full transition-colors relative cursor-pointer shrink-0"
              style={{
                backgroundColor: autoRedact ? '#F43F5E' : 'var(--border-strong)',
              }}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  autoRedact ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div
            className="flex items-center justify-between gap-3 pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="text-[12.5px] font-medium" style={{ color: 'var(--text-primary)' }}>
                Keep capture history
              </div>
              <div className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                Last 30 captures, stored only on this computer
              </div>
              <button
                type="button"
                disabled={historyCleared}
                onClick={() => {
                  void window.pinsnap?.historyClear().then(() => {
                    setHistoryCleared(true);
                    onHistoryCleared();
                  });
                }}
                className="mt-1 text-[11.5px] font-medium cursor-pointer hover:underline disabled:no-underline disabled:cursor-default"
                style={{ color: 'var(--text-secondary)' }}
              >
                {historyCleared ? 'History cleared' : 'Clear history'}
              </button>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={keepHistory}
              aria-label="Keep capture history"
              onClick={() => setKeepHistory((v) => !v)}
              className="w-10 h-5.5 rounded-full transition-colors relative cursor-pointer shrink-0"
              style={{
                backgroundColor: keepHistory ? '#F43F5E' : 'var(--border-strong)',
              }}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  keepHistory ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Launch at Login */}
          <div
            className="flex items-center justify-between gap-3 pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="text-[12.5px] font-medium" style={{ color: 'var(--text-primary)' }}>
                Launch PinSnap at login
              </div>
              <div className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                Start quietly in your menu bar / tray when your computer starts
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={openAtLogin}
              onClick={() => setOpenAtLogin((v) => !v)}
              className="w-10 h-5.5 rounded-full transition-colors relative cursor-pointer shrink-0"
              style={{
                backgroundColor: openAtLogin ? '#F43F5E' : 'var(--border-strong)',
              }}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  openAtLogin ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Screenshot Folder Watcher */}
          <div
            className="flex items-center justify-between gap-3 pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="text-[12.5px] font-medium" style={{ color: 'var(--text-primary)' }}>
                Auto-watch OS screenshot folder
              </div>
              <div className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                Show a 5-second floating toast when a new screenshot is saved
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={watchScreenshots}
              onClick={() => setWatchScreenshots((v) => !v)}
              className="w-10 h-5.5 rounded-full transition-colors relative cursor-pointer shrink-0"
              style={{
                backgroundColor: watchScreenshots ? '#F43F5E' : 'var(--border-strong)',
              }}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  watchScreenshots ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Watched Folder */}
          <div className="space-y-1">
            <label className="block text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              Watched Screenshot Folder
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={screenshotFolder}
                onChange={(e) => setScreenshotFolder(e.target.value)}
                className="flex-1 h-8 px-2.5 rounded-md border text-[12px] font-mono outline-none select-text"
                style={{
                  backgroundColor: 'var(--surface-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => void handleBrowse('watch')}
                className="h-8 px-2.5 rounded-md border flex items-center gap-1 text-[12px] cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Browse</span>
              </button>
            </div>
          </div>

          {/* Export Save Folder */}
          <div className="space-y-1">
            <label className="block text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              PinSnap Auto-Save Folder
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={saveFolder}
                onChange={(e) => setSaveFolder(e.target.value)}
                className="flex-1 h-8 px-2.5 rounded-md border text-[12px] font-mono outline-none select-text"
                style={{
                  backgroundColor: 'var(--surface-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => void handleBrowse('save')}
                className="h-8 px-2.5 rounded-md border flex items-center gap-1 text-[12px] cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Browse</span>
              </button>
            </div>
          </div>

          {/* Auto-cleanup retention */}
          <div
            className="space-y-2 pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <label className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                Auto-Cleanup Saved Exports
              </label>
              {storageStats && (
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {storageStats.count} {storageStats.count === 1 ? 'file' : 'files'} ·{' '}
                  {formatBytes(storageStats.totalBytes)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="grid grid-cols-4 gap-1.5 flex-1">
                {[
                  { value: 15, label: 'Last 15' },
                  { value: 30, label: 'Last 30' },
                  { value: 50, label: 'Last 50' },
                  { value: 0, label: 'All' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMaxSavedExports(opt.value)}
                    className="h-7 rounded-md border text-[11.5px] font-medium cursor-pointer"
                    style={{
                      backgroundColor:
                        maxSavedExports === opt.value
                          ? 'var(--surface-active)'
                          : 'var(--surface-canvas)',
                      borderColor:
                        maxSavedExports === opt.value ? '#F43F5E' : 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={clearingStorage || !storageStats || storageStats.count === 0}
                onClick={() => void handleClearStorage()}
                title="Delete all auto-saved pinsnap-*.png files now"
                className="h-7 px-2.5 rounded-md border text-[11.5px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-default hover:text-rose-500"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* Default Prompt Format */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              Default Prompt Format
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['agent', 'Agent Prompt'],
                  ['bullets', 'Bullet List'],
                  ['compact', 'Compact'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDefaultPromptFormat(id)}
                  className="h-8 rounded-md border text-[12px] font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      defaultPromptFormat === id ? 'var(--surface-active)' : 'var(--surface-canvas)',
                    borderColor:
                      defaultPromptFormat === id ? '#F43F5E' : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div
          className="flex items-center justify-end gap-2 px-4 py-3 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-md text-[12.5px] font-medium border cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="h-8 px-3.5 rounded-md text-[12.5px] font-semibold text-white bg-[#F43F5E] hover:bg-[#E11D48] cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
