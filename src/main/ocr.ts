import { app } from 'electron';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  formatOcrBlocksToMarkdown,
  formatPlainOcrToMarkdown,
  type OcrBlock,
} from '../shared/ocrMarkdown';
import type { OcrResult } from '../shared/types';

function getMacOcrBinaryPath(): string | null {
  const candidates = app.isPackaged
    ? [path.join(process.resourcesPath, 'bin', 'pinsnap-ocr')]
    : [path.join(__dirname, '../../build/bin/pinsnap-ocr')];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

const MAC_VISION_SWIFT = `
import Foundation
import Vision
import AppKit

guard CommandLine.arguments.count > 1 else { exit(1) }
let imagePath = CommandLine.arguments[1]
guard let nsImage = NSImage(contentsOfFile: imagePath),
      let tiffData = nsImage.tiffRepresentation,
      let bitmap = NSBitmapImageRep(data: tiffData),
      let cgImage = bitmap.cgImage else {
  fputs("Could not load image\\n", stderr)
  exit(1)
}

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = true

let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
do {
  try handler.perform([request])
  let observations = request.results ?? []
  let lines = observations.compactMap { $0.topCandidates(1).first?.string }
  print(lines.joined(separator: "\\n"))
} catch {
  fputs("\\(error.localizedDescription)\\n", stderr)
  exit(1)
}
`;

const WIN_OCR_PS = `
param([string]$ImagePath)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
function Await($WinRtTask, $ResultType) {
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0].MakeGenericMethod($ResultType)
  $task = $asTask.Invoke($null, @($WinRtTask))
  $task.Wait()
  return $task.Result
}
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImagePath)) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
Write-Output $result.Text
`;

export async function extractTextFromImageBuffer(pngBuffer: Buffer): Promise<OcrResult> {
  const tempPng = path.join(
    os.tmpdir(),
    `pinsnap-ocr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.png`,
  );
  fs.writeFileSync(tempPng, pngBuffer);

  try {
    if (process.platform === 'darwin') {
      const nativeBin = getMacOcrBinaryPath();
      const raw = await new Promise<string>((resolve, reject) => {
        const cmd = nativeBin ?? '/usr/bin/swift';
        const args = nativeBin ? [tempPng] : ['-e', MAC_VISION_SWIFT, tempPng];
        execFile(
          cmd,
          args,
          { timeout: 25_000, maxBuffer: 4 * 1024 * 1024 },
          (err, stdout, stderr) => {
            if (err) {
              reject(new Error(stderr?.trim() || err.message));
            } else {
              resolve(stdout.trim());
            }
          },
        );
      });

      let formatted = raw;
      if (nativeBin && raw.startsWith('[')) {
        try {
          const blocks = JSON.parse(raw) as OcrBlock[];
          formatted = formatOcrBlocksToMarkdown(blocks);
        } catch {
          formatted = formatPlainOcrToMarkdown(raw);
        }
      } else {
        formatted = formatPlainOcrToMarkdown(raw);
      }
      return { ok: true, text: formatted };
    }

    if (process.platform === 'win32') {
      const text = await new Promise<string>((resolve, reject) => {
        execFile(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-Command', WIN_OCR_PS, tempPng],
          { timeout: 25_000, maxBuffer: 4 * 1024 * 1024 },
          (err, stdout, stderr) => {
            if (err) {
              reject(new Error(stderr?.trim() || err.message));
            } else {
              resolve(stdout.trim());
            }
          },
        );
      });
      return { ok: true, text: formatPlainOcrToMarkdown(text) };
    }

    return { ok: false, error: 'OCR is currently supported on macOS and Windows.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'OCR failed',
    };
  } finally {
    fs.rmSync(tempPng, { force: true });
  }
}
