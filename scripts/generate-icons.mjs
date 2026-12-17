import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';

const ROOT = path.resolve(import.meta.dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const BUILD = path.join(ROOT, 'build');

fs.mkdirSync(ASSETS, { recursive: true });
fs.mkdirSync(BUILD, { recursive: true });

function renderSvgToPng(svgPath, width) {
  const svg = fs.readFileSync(svgPath, 'utf8');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
  });
  return Buffer.from(resvg.render().asPng());
}

/**
 * Pack an array of { size, pngBuffer } into a valid multi-resolution Windows .ico file
 * using standard PNG-in-ICO entries (supported by Windows Vista+ and electron-builder).
 */
function createIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = icon
  header.writeUInt16LE(entries.length, 4);

  const dirEntries = [];
  let offset = 6 + entries.length * 16;

  for (const { size, data } of entries) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width (0 means 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height (0 means 256)
    entry.writeUInt8(0, 2); // color palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8); // image size
    entry.writeUInt32LE(offset, 12); // image offset
    dirEntries.push(entry);
    offset += data.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.data)]);
}

const iconSvg = path.join(ASSETS, 'icon.svg');
const traySvg = path.join(ASSETS, 'tray.svg');

// 1. Primary 1024x1024 PNG
const icon1024 = renderSvgToPng(iconSvg, 1024);
fs.writeFileSync(path.join(ASSETS, 'icon.png'), icon1024);
console.log('Generated assets/icon.png (1024x1024)');

// 2. macOS monochrome menu bar tray icons (18x18 & 36x36 @2x)
fs.writeFileSync(path.join(ASSETS, 'trayTemplate.png'), renderSvgToPng(traySvg, 18));
fs.writeFileSync(path.join(ASSETS, 'trayTemplate@2x.png'), renderSvgToPng(traySvg, 36));
console.log('Generated assets/trayTemplate.png & trayTemplate@2x.png');

// 3. Windows tray icon (32x32 colored)
fs.writeFileSync(path.join(ASSETS, 'tray-win.png'), renderSvgToPng(iconSvg, 32));
console.log('Generated assets/tray-win.png (32x32)');

// 4. Windows multi-size .ico (16, 32, 48, 64, 128, 256)
const icoSizes = [16, 32, 48, 64, 128, 256];
const icoEntries = icoSizes.map((size) => ({
  size,
  data: renderSvgToPng(iconSvg, size),
}));
fs.writeFileSync(path.join(BUILD, 'icon.ico'), createIco(icoEntries));
console.log(`Generated build/icon.ico (${icoSizes.join(', ')})`);

// 5. macOS .icns via iconutil (when on macOS)
if (process.platform === 'darwin') {
  const iconsetDir = path.join(BUILD, 'icon.iconset');
  fs.rmSync(iconsetDir, { recursive: true, force: true });
  fs.mkdirSync(iconsetDir, { recursive: true });

  const macSizes = [
    ['icon_16x16.png', 16],
    ['icon_16x16@2x.png', 32],
    ['icon_32x32.png', 32],
    ['icon_32x32@2x.png', 64],
    ['icon_128x128.png', 128],
    ['icon_128x128@2x.png', 256],
    ['icon_256x256.png', 256],
    ['icon_256x256@2x.png', 512],
    ['icon_512x512.png', 512],
    ['icon_512x512@2x.png', 1024],
  ];

  for (const [filename, size] of macSizes) {
    fs.writeFileSync(path.join(iconsetDir, filename), renderSvgToPng(iconSvg, size));
  }

  execFileSync('iconutil', ['-c', 'icns', iconsetDir, '-o', path.join(BUILD, 'icon.icns')]);
  fs.rmSync(iconsetDir, { recursive: true, force: true });
  console.log('Generated build/icon.icns');
} else {
  console.log('Skipping build/icon.icns (non-macOS host)');
}
