import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'scripts', 'pinsnap-ocr.swift');
const OUT_DIR = path.join(ROOT, 'build', 'bin');
const OUT_BIN = path.join(OUT_DIR, 'pinsnap-ocr');

if (process.platform !== 'darwin') {
  console.log('Skipping native macOS OCR helper build (non-macOS host)');
  process.exit(0);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
execFileSync('swiftc', ['-O', SRC, '-o', OUT_BIN], { stdio: 'inherit' });
fs.chmodSync(OUT_BIN, 0o755);
console.log(`Built native macOS OCR helper: ${OUT_BIN}`);
