import path from 'node:path';

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

/**
 * Determines whether a newly created file in a watched screenshot directory
 * should trigger the PinSnap floating toast.
 *
 * Strictly ignores:
 * - non-image files (.DS_Store, .txt, .mov, etc.)
 * - hidden / dotfiles or macOS/Windows temporary screenshot buffers (.Screenshot..., *.tmp, *.part, ~*)
 * - PinSnap's own saved exports (pinsnap-*.png or anything inside a PinSnap save folder)
 */
export function isWatchableScreenshot(
  filePathOrName: string,
  saveFolder?: string,
): boolean {
  if (!filePathOrName || typeof filePathOrName !== 'string') {
    return false;
  }

  const normalized = filePathOrName.replace(/\\/g, '/');
  const baseName = path.posix.basename(normalized);
  if (!baseName) return false;

  // Ignore hidden files and temp/partial files
  if (
    baseName.startsWith('.') ||
    baseName.startsWith('~') ||
    baseName.endsWith('.tmp') ||
    baseName.endsWith('.part') ||
    baseName.endsWith('.crdownload')
  ) {
    return false;
  }

  // Ignore PinSnap's own exported files to prevent recursive loops
  const lowerBase = baseName.toLowerCase();
  if (lowerBase.startsWith('pinsnap-')) {
    return false;
  }

  if (saveFolder) {
    const normSave = saveFolder.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
    const normPath = normalized.toLowerCase();
    if (normSave && (normPath.startsWith(`${normSave}/`) || normPath === normSave)) {
      return false;
    }
  }

  const ext = path.posix.extname(lowerBase);
  return ALLOWED_IMAGE_EXTENSIONS.has(ext);
}
