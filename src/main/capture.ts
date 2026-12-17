import { desktopCapturer, nativeImage, screen } from 'electron';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ImageDocument } from '../shared/types';
import {
  closeCaptureOverlay,
  getMainWindow,
  openCaptureOverlay,
  sendImageToMainWindow,
} from './windows';

let pendingOverlayCapture: {
  sourceImage: Electron.NativeImage;
  scaleFactor: number;
  resolve: (result: { ok: boolean; canceled?: boolean; error?: string }) => void;
} | null = null;

function captureMacNative(): Promise<{ ok: boolean; canceled?: boolean; error?: string }> {
  return new Promise((resolve) => {
    const tempFile = path.join(
      os.tmpdir(),
      `pinsnap-capture-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.png`,
    );

    const mainWin = getMainWindow();
    const wasVisible = Boolean(mainWin && mainWin.isVisible());
    if (wasVisible && mainWin) {
      mainWin.hide();
    }

    // Small delay so macOS hides PinSnap cleanly before interactive crosshair starts
    setTimeout(() => {
      execFile('screencapture', ['-i', '-r', tempFile], (error) => {
        if (error || !fs.existsSync(tempFile)) {
          if (wasVisible && mainWin && !mainWin.isDestroyed()) {
            mainWin.show();
          }
          resolve({ ok: false, canceled: true });
          return;
        }

        try {
          const img = nativeImage.createFromPath(tempFile);
          const { width, height } = img.getSize();
          const dataUrl = img.toDataURL();
          fs.rmSync(tempFile, { force: true });

          if (width === 0 || height === 0) {
            resolve({ ok: false, error: 'Captured image was empty.' });
            return;
          }

          const doc: ImageDocument = {
            dataUrl,
            width,
            height,
            sourceLabel: 'Screen Capture',
          };
          sendImageToMainWindow(doc);
          resolve({ ok: true });
        } catch (readErr) {
          fs.rmSync(tempFile, { force: true });
          resolve({
            ok: false,
            error: readErr instanceof Error ? readErr.message : 'Failed to read capture',
          });
        }
      });
    }, 120);
  });
}

async function captureWithOverlay(): Promise<{ ok: boolean; canceled?: boolean; error?: string }> {
  const mainWin = getMainWindow();
  const wasVisible = Boolean(mainWin && mainWin.isVisible());
  if (wasVisible && mainWin) {
    mainWin.hide();
  }

  await new Promise((r) => setTimeout(r, 140));

  try {
    const display = screen.getPrimaryDisplay();
    const scaleFactor = display.scaleFactor || 1;
    const width = Math.round(display.bounds.width * scaleFactor);
    const height = Math.round(display.bounds.height * scaleFactor);

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width, height },
    });

    const primary =
      sources.find((s) => s.display_id === String(display.id)) ?? sources[0];

    if (!primary || primary.thumbnail.isEmpty()) {
      if (wasVisible && mainWin && !mainWin.isDestroyed()) mainWin.show();
      return {
        ok: false,
        error: 'Unable to access screen capture. Please check OS Screen Recording permissions.',
      };
    }

    const sourceImage = primary.thumbnail;
    return await new Promise((resolve) => {
      pendingOverlayCapture = { sourceImage, scaleFactor, resolve };
      openCaptureOverlay({
        dataUrl: sourceImage.toDataURL(),
        screenWidth: display.bounds.width,
        screenHeight: display.bounds.height,
        scaleFactor,
      });
    });
  } catch (err) {
    if (wasVisible && mainWin && !mainWin.isDestroyed()) mainWin.show();
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Screen capture failed',
    };
  }
}

export async function startScreenCapture(): Promise<{
  ok: boolean;
  canceled?: boolean;
  error?: string;
}> {
  if (process.platform === 'darwin') {
    return captureMacNative();
  }
  return captureWithOverlay();
}

export function completeRegionCapture(
  rect: { x: number; y: number; width: number; height: number } | null,
): void {
  closeCaptureOverlay();
  if (!pendingOverlayCapture) return;

  const { sourceImage, scaleFactor, resolve } = pendingOverlayCapture;
  pendingOverlayCapture = null;

  if (!rect || rect.width < 4 || rect.height < 4) {
    const mainWin = getMainWindow();
    if (mainWin && !mainWin.isDestroyed()) mainWin.show();
    resolve({ ok: false, canceled: true });
    return;
  }

  try {
    const imgSize = sourceImage.getSize();
    const cropX = Math.max(0, Math.round(rect.x * scaleFactor));
    const cropY = Math.max(0, Math.round(rect.y * scaleFactor));
    const cropW = Math.min(imgSize.width - cropX, Math.round(rect.width * scaleFactor));
    const cropH = Math.min(imgSize.height - cropY, Math.round(rect.height * scaleFactor));

    const cropped = sourceImage.crop({
      x: cropX,
      y: cropY,
      width: Math.max(1, cropW),
      height: Math.max(1, cropH),
    });

    const { width, height } = cropped.getSize();
    sendImageToMainWindow({
      dataUrl: cropped.toDataURL(),
      width,
      height,
      sourceLabel: 'Screen Capture',
    });
    resolve({ ok: true });
  } catch (err) {
    resolve({
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to crop capture region',
    });
  }
}

export function readImageDocumentFromPath(filePath: string): ImageDocument | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const img = nativeImage.createFromPath(filePath);
    if (img.isEmpty()) return null;
    const { width, height } = img.getSize();
    return {
      dataUrl: img.toDataURL(),
      width,
      height,
      sourceLabel: path.basename(filePath),
      sourcePath: filePath,
    };
  } catch {
    return null;
  }
}
