#!/usr/bin/env node
/**
 * NoirFlow — Cross-Browser MV3 Packager (Zero npm dependencies, pure Node.js)
 * Builds native packages from the single shared `extension/` source tree:
 *   - dist/chromium/ + dist/NoirFlow-chromium.zip
 *     (Chrome, Dia, Edge, Brave, Opera, Vivaldi)
 *   - dist/firefox/  + dist/NoirFlow-firefox.zip
 *     (Firefox Desktop 140+ & Android 142+)
 *
 * Preserves dist/safari, dist/NoirFlow.app, and scripts/build-safari.sh untouched.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');
const DIST_DIR = path.join(ROOT, 'dist');

const CHROMIUM_DIR = path.join(DIST_DIR, 'chromium');
const FIREFOX_DIR = path.join(DIST_DIR, 'firefox');
const CHROMIUM_ZIP = path.join(DIST_DIR, 'NoirFlow-chromium.zip');
const FIREFOX_ZIP = path.join(DIST_DIR, 'NoirFlow-firefox.zip');

const IGNORED_NAMES = new Set(['.DS_Store', 'Thumbs.db']);

// Precomputed CRC-32 lookup table (IEEE 802.3) so ZIP generation works on every Node version.
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC32_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date) {
  const d = date || new Date();
  const year = Math.max(1980, d.getFullYear()) - 1980;
  const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const dosDate = (year << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { dosTime, dosDate };
}

function collectRelativeFiles(baseDir, currentDir = baseDir, out = []) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (IGNORED_NAMES.has(entry.name)) continue;
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectRelativeFiles(baseDir, full, out);
    } else if (entry.isFile()) {
      // Always use POSIX forward slashes inside ZIP archives
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      out.push({ rel, full });
    }
  }
  return out;
}

/**
 * Pure Node.js ZIP writer placing directory contents directly at archive root.
 */
function createZipFromDir(sourceDir, outZipPath) {
  const files = collectRelativeFiles(sourceDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  // Fixed deterministic timestamp for reproducible builds
  const { dosTime, dosDate } = toDosTimeDate(new Date('2026-01-01T00:00:00Z'));

  for (const { rel, full } of files) {
    const raw = fs.readFileSync(full);
    const nameBuf = Buffer.from(rel, 'utf8');
    const checksum = crc32(raw);
    const deflated = zlib.deflateRawSync(raw, { level: 9 });
    const useStore = deflated.length >= raw.length;
    const payload = useStore ? raw : deflated;
    const method = useStore ? 0 : 8;

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    localParts.push(localHeader, nameBuf, payload);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 filename flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra length
    centralHeader.writeUInt16LE(0, 32); // comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal file attrs
    centralHeader.writeUInt32LE(0, 38); // external file attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralSize = centralParts.reduce((sum, b) => sum + b.length, 0);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0); // EOCD signature
  endRecord.writeUInt16LE(0, 4); // disk number
  endRecord.writeUInt16LE(0, 6); // disk with central dir
  endRecord.writeUInt16LE(files.length, 8); // entries on this disk
  endRecord.writeUInt16LE(files.length, 10); // total entries
  endRecord.writeUInt32LE(centralSize, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20); // comment length

  fs.mkdirSync(path.dirname(outZipPath), { recursive: true });
  fs.writeFileSync(outZipPath, Buffer.concat([...localParts, ...centralParts, endRecord]));
  return files.length;
}

function copyTree(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (IGNORED_NAMES.has(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyTree(srcPath, dstPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function readBaseManifest() {
  const manifestPath = path.join(EXT_DIR, 'manifest.json');
  return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
}

function transformChromiumManifest(base) {
  const m = structuredClone(base);
  m.description = String(m.description || '').replace(/\s+for Safari\b/i, '');
  m.background = {
    service_worker: 'background/service-worker.js'
  };
  delete m.browser_specific_settings;
  return m;
}

function transformFirefoxManifest(base) {
  const m = structuredClone(base);
  m.description = String(m.description || '').replace(/\s+for Safari\b/i, '');
  // Firefox MV3 runs background scripts in an event page without importScripts(),
  // so shared/config.js must load right before background/service-worker.js.
  m.background = {
    scripts: ['shared/config.js', 'background/service-worker.js']
  };
  m.browser_specific_settings = {
    gecko: {
      id: 'noirflow@abdulrhmanpromax.dev',
      strict_min_version: '140.0',
      data_collection_permissions: {
        required: ['none']
      }
    },
    gecko_android: {
      strict_min_version: '142.0'
    }
  };
  return m;
}

function writeManifest(targetDir, manifest) {
  fs.writeFileSync(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
}

function buildTarget({ label, targetDir, zipPath, transform }) {
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.rmSync(zipPath, { force: true });

  copyTree(EXT_DIR, targetDir);
  const manifest = transform(readBaseManifest());
  writeManifest(targetDir, manifest);

  const fileCount = createZipFromDir(targetDir, zipPath);
  const sizeKb = (fs.statSync(zipPath).size / 1024).toFixed(1);
  console.log(`==> Built ${label}: ${path.relative(ROOT, targetDir)}/ & ${path.relative(ROOT, zipPath)} (${fileCount} files, ${sizeKb} KB)`);
}

function main() {
  if (!fs.existsSync(EXT_DIR)) {
    console.error(`ERROR: Shared extension source directory not found: ${EXT_DIR}`);
    process.exit(1);
  }

  fs.mkdirSync(DIST_DIR, { recursive: true });

  buildTarget({
    label: 'Chromium (Chrome, Dia, Edge, Brave, Opera, Vivaldi)',
    targetDir: CHROMIUM_DIR,
    zipPath: CHROMIUM_ZIP,
    transform: transformChromiumManifest
  });

  buildTarget({
    label: 'Firefox (Desktop 140+ & Android 142+)',
    targetDir: FIREFOX_DIR,
    zipPath: FIREFOX_ZIP,
    transform: transformFirefoxManifest
  });
}

main();
