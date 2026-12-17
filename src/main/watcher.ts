import { nativeImage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { AppSettings } from '../shared/types';
import { isWatchableScreenshot } from '../shared/watcherFilter';
import { showScreenshotToast } from './windows';

let activeWatcher: fs.FSWatcher | null = null;
const recentlyHandled = new Set<string>();
const pendingTimers = new Map<string, NodeJS.Timeout>();

function rememberFile(filePath: string): void {
  recentlyHandled.add(filePath);
  if (recentlyHandled.size > 120) {
    const first = recentlyHandled.values().next().value;
    if (first) recentlyHandled.delete(first);
  }
}

export function stopScreenshotWatcher(): void {
  if (activeWatcher) {
    try {
      activeWatcher.close();
    } catch {
      // Ignore close errors
    }
    activeWatcher = null;
  }
  for (const timer of pendingTimers.values()) {
    clearTimeout(timer);
  }
  pendingTimers.clear();
}

export function startScreenshotWatcher(settings: AppSettings): void {
  stopScreenshotWatcher();

  if (!settings.watchScreenshots) return;
  const folder = settings.screenshotFolder;
  if (!folder || !fs.existsSync(folder)) return;

  // Snapshot existing files so we only react to newly created screenshots
  try {
    const existing = fs.readdirSync(folder);
    for (const name of existing) {
      rememberFile(path.join(folder, name));
    }
  } catch {
    // Ignore read errors
  }

  try {
    activeWatcher = fs.watch(folder, (_eventType, filename) => {
      if (!filename) return;
      const fullPath = path.join(folder, filename.toString());

      if (!isWatchableScreenshot(fullPath, settings.saveFolder)) {
        return;
      }

      if (recentlyHandled.has(fullPath)) {
        return;
      }

      const existingTimer = pendingTimers.get(fullPath);
      if (existingTimer) clearTimeout(existingTimer);

      // Wait briefly for OS to finish writing the screenshot file
      const timer = setTimeout(() => {
        pendingTimers.delete(fullPath);
        if (recentlyHandled.has(fullPath)) return;

        try {
          if (!fs.existsSync(fullPath)) return;
          const stat = fs.statSync(fullPath);
          if (!stat.isFile() || stat.size === 0) return;

          const img = nativeImage.createFromPath(fullPath);
          if (img.isEmpty()) return;

          rememberFile(fullPath);
          const preview = img.resize({ width: 160, quality: 'good' }).toDataURL();
          showScreenshotToast({
            filePath: fullPath,
            fileName: path.basename(fullPath),
            previewDataUrl: preview,
          });
        } catch {
          // Ignore transient filesystem read errors
        }
      }, 420);

      pendingTimers.set(fullPath, timer);
    });

    activeWatcher.on('error', (err) => {
      console.error('[PinSnap] Watcher error:', err);
    });
  } catch (err) {
    console.error('[PinSnap] Failed to start screenshot watcher:', err);
  }
}
