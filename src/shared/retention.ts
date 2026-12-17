export interface ExportFileEntry {
  name: string;
  mtimeMs: number;
  sizeBytes?: number;
}

/**
 * Pure retention selector: given files in PinSnap's auto-save folder,
 * returns the list of older `pinsnap-*.png` filenames to delete so at most
 * `maxKeep` newest auto-exports remain. Never touches user-named files.
 *
 * `maxKeep <= 0` disables pruning (keep unlimited).
 */
export function selectExportsToPrune(
  entries: ExportFileEntry[],
  maxKeep: number,
): string[] {
  if (maxKeep <= 0) return [];

  const managed = entries
    .filter((e) => /^pinsnap-\d{8}-\d{6}(?:-[a-z0-9]+)?\.png$/i.test(e.name))
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));

  if (managed.length <= maxKeep) return [];
  return managed.slice(maxKeep).map((e) => e.name);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
