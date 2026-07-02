#!/usr/bin/env node
/**
 * Creates NexusDesk packaging assets: icon.png, icon.icns (macOS), icon.ico (Windows), dmg-background.png.
 * Uses macOS `sips` / `iconutil` when available; writes PNG via SVG on all platforms when possible.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.join(__dirname, '../assets');
const iconSvg = path.join(assetsDir, 'icon.svg');
const iconPng = path.join(assetsDir, 'icon.png');
const iconIcns = path.join(assetsDir, 'icon.icns');
const iconIco = path.join(assetsDir, 'icon.ico');
const dmgBackground = path.join(assetsDir, 'dmg-background.png');
const iconsetDir = path.join(assetsDir, 'icon.iconset');

function run(cmd) {
  execSync(cmd, { stdio: 'inherit' });
}

function hasCommand(name) {
  try {
    execSync(`command -v ${name}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/** NexusDesk brand mark: rounded blue tile with white N */
function writeIconSvg() {
  writeFileSync(
    iconSvg,
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#4f8ef7"/>
      <stop offset="100%" style="stop-color:#3b6fd4"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="224" fill="url(#bg)"/>
  <text x="512" y="580" font-family="system-ui,-apple-system,sans-serif" font-size="420" font-weight="700"
        fill="#ffffff" text-anchor="middle">N</text>
</svg>`,
  );
}

/** Minimal ICO writer (PNG-in-ICO for 256×256 — sufficient for Electron Forge on Windows). */
function writeIcoFromPng(pngPath, icoPath) {
  const png = readFileSync(pngPath);
  const pngSize = png.length;
  const headerSize = 6;
  const entrySize = 16;
  const offset = headerSize + entrySize;
  const buf = Buffer.alloc(offset + pngSize);
  buf.writeUInt16LE(0, 0);
  buf.writeUInt16LE(1, 2);
  buf.writeUInt16LE(1, 4);
  buf.writeUInt8(0, 6);
  buf.writeUInt8(0, 7);
  buf.writeUInt8(0, 8);
  buf.writeUInt8(0, 9);
  buf.writeUInt16LE(1, 10);
  buf.writeUInt16LE(32, 12);
  buf.writeUInt32LE(pngSize, 14);
  buf.writeUInt32LE(offset, 18);
  png.copy(buf, offset);
  writeFileSync(icoPath, buf);
}

mkdirSync(assetsDir, { recursive: true });
writeIconSvg();

if (hasCommand('sips')) {
  run(`sips -s format png -z 1024 1024 "${iconSvg}" --out "${iconPng}"`);
} else {
  console.warn('[NexusDesk] sips not found — keep icon.svg; add icon.png manually for packaging.');
}

if (process.platform === 'darwin' && hasCommand('sips') && existsSync(iconPng)) {
  if (!existsSync(iconIcns)) {
    rmSync(iconsetDir, { recursive: true, force: true });
    mkdirSync(iconsetDir, { recursive: true });
    const sizes = [16, 32, 128, 256, 512];
    for (const size of sizes) {
      run(`sips -z ${size} ${size} "${iconPng}" --out "${path.join(iconsetDir, `icon_${size}x${size}.png`)}"`);
      if (size <= 256) {
        const dbl = size * 2;
        run(
          `sips -z ${dbl} ${dbl} "${iconPng}" --out "${path.join(iconsetDir, `icon_${size}x${size}@2x.png`)}"`,
        );
      }
    }
    run(`iconutil -c icns "${iconsetDir}" -o "${iconIcns}"`);
    rmSync(iconsetDir, { recursive: true, force: true });
  }

  if (!existsSync(iconIco) && existsSync(iconPng)) {
    const tmp256 = path.join(assetsDir, '.icon-256.png');
    run(`sips -z 256 256 "${iconPng}" --out "${tmp256}"`);
    if (hasCommand('convert')) {
      run(`convert "${tmp256}" -define icon:auto-resize=256,128,64,48,32,16 "${iconIco}"`);
    } else {
      writeIcoFromPng(tmp256, iconIco);
    }
    rmSync(tmp256, { force: true });
  }
}

if (!existsSync(dmgBackground) && hasCommand('sips')) {
  const tmpSvg = path.join(assetsDir, '.dmg-bg.svg');
  writeFileSync(
    tmpSvg,
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#0f1117"/>
      <stop offset="100%" style="stop-color:#161b22"/>
    </linearGradient>
  </defs>
  <rect width="600" height="400" fill="url(#g)"/>
</svg>`,
  );
  run(`sips -s format png "${tmpSvg}" --out "${dmgBackground}"`);
  rmSync(tmpSvg, { force: true });
}

console.log('[NexusDesk] Packaging assets in apps/desktop/assets/');
if (existsSync(iconIcns)) console.log('  ✓ icon.icns');
if (existsSync(iconIco)) console.log('  ✓ icon.ico');
if (existsSync(iconPng)) console.log('  ✓ icon.png');
if (existsSync(dmgBackground)) console.log('  ✓ dmg-background.png');
