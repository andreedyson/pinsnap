import { app } from 'electron';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AppSettings } from '../shared/types';

function expandHome(inputPath: string): string {
  if (inputPath === '~') return os.homedir();
  if (inputPath.startsWith('~/') || inputPath.startsWith('~\\')) {
    return path.join(os.homedir(), inputPath.slice(2));
  }
  return inputPath;
}

export function detectDefaultScreenshotFolder(): string {
  if (process.platform === 'darwin') {
    try {
      const raw = execFileSync('defaults', ['read', 'com.apple.screencapture', 'location'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (raw) {
        const expanded = expandHome(raw);
        if (fs.existsSync(expanded)) {
          return expanded;
        }
      }
    } catch {
      // Fallback to Desktop when custom macOS screenshot location is unset
    }
    return path.join(os.homedir(), 'Desktop');
  }

  if (process.platform === 'win32') {
    const winScreenshots = path.join(os.homedir(), 'Pictures', 'Screenshots');
    if (fs.existsSync(winScreenshots)) {
      return winScreenshots;
    }
    return path.join(os.homedir(), 'Pictures');
  }

  return path.join(os.homedir(), 'Pictures');
}

export function getDefaultSettings(): AppSettings {
  return {
    hotkey: 'CommandOrControl+Shift+6',
    watchScreenshots: true,
    screenshotFolder: detectDefaultScreenshotFolder(),
    defaultPromptFormat: 'agent',
    theme: 'system',
    saveFolder: path.join(os.homedir(), 'Pictures', 'PinSnap'),
    maxSavedExports: 30,
    openAtLogin: false,
  };
}

function getSettingsPath(): string {
  return path.join(app.getPath('userData'), 'settings.json');
}

let cachedSettings: AppSettings | null = null;

export function loadSettings(): AppSettings {
  if (cachedSettings) return cachedSettings;
  const defaults = getDefaultSettings();
  try {
    const filePath = getSettingsPath();
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<AppSettings>;
      cachedSettings = { ...defaults, ...parsed };
      return cachedSettings;
    }
  } catch {
    // Ignore malformed settings and use defaults
  }
  cachedSettings = defaults;
  return cachedSettings;
}

export function saveSettings(patch: Partial<AppSettings>): AppSettings {
  const next: AppSettings = { ...loadSettings(), ...patch };
  cachedSettings = next;
  try {
    const filePath = getSettingsPath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf8');
  } catch (err) {
    console.error('[PinSnap] Failed to persist settings:', err);
  }
  return next;
}
