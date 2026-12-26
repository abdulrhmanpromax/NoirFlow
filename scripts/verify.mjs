#!/usr/bin/env node
/**
 * NoirFlow — Automated Pre-Flight Verification (Zero-Error Gate)
 * Checks:
 *   1. manifest.json JSON validity & Safari MV3 compliance
 *   2. Existence of all referenced icons, scripts, stylesheets, HTML pages & locale files
 *   3. JS syntax check (`node --check`) on every JS file
 *   4. CSS brace balance & basic hygiene
 *   5. EN/AR localization key parity
 *   6. Zero external CDN/network URLs & strict CSP compliance
 *   7. Unit tests for config normalization, schedule windowing, and WCAG contrast math
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');

let passed = 0;
let failed = 0;
const warnings = [];

function pass(msg) {
  passed++;
  console.log(`  PASS  ${msg}`);
}

function fail(msg) {
  failed++;
  console.error(`  FAIL  ${msg}`);
}

function warn(msg) {
  warnings.push(msg);
  console.warn(`  WARN  ${msg}`);
}

function existsExt(relPath) {
  return fs.existsSync(path.join(EXT_DIR, relPath));
}

function flattenKeys(obj, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out.push(...flattenKeys(v, key));
    } else {
      out.push(key);
    }
  }
  return out;
}

function collectFiles(dir, extFilter) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, extFilter));
    } else if (!extFilter || extFilter.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

console.log('\n=== NoirFlow Automated Pre-Flight Verification ===\n');

// 1. Validate app.config.json & manifest.json
console.log('[1] Manifest & Config Validation');
let manifest;
try {
  const appCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/app.config.json'), 'utf8'));
  if (appCfg.appName && appCfg.bundleId && appCfg.extensionBundleId) {
    pass('config/app.config.json is valid and complete');
  } else {
    fail('config/app.config.json missing required identity fields');
  }
} catch (err) {
  fail(`config/app.config.json parse error: ${err.message}`);
}

try {
  manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'manifest.json'), 'utf8'));
  if (manifest.manifest_version === 3) pass('manifest_version is 3');
  else fail(`Expected manifest_version 3, got ${manifest.manifest_version}`);

  if (manifest.background && manifest.background.service_worker) {
    if (existsExt(manifest.background.service_worker)) pass(`Service worker exists: ${manifest.background.service_worker}`);
    else fail(`Missing service worker: ${manifest.background.service_worker}`);
  } else {
    fail('manifest missing background.service_worker');
  }

  // Ensure Chrome-only unsupported keys aren't present
  const chromeOnlyKeys = ['chrome_url_overrides', 'chrome_settings_overrides', 'side_panel', 'sandbox', 'externally_connectable'];
  const badKeys = chromeOnlyKeys.filter((k) => k in manifest);
  if (badKeys.length === 0) pass('No Chrome-only unsupported MV3 keys in manifest.json');
  else fail(`Unsupported manifest keys: ${badKeys.join(', ')}`);

  // Validate icons
  for (const [size, iconPath] of Object.entries(manifest.icons || {})) {
    if (existsExt(iconPath)) pass(`Icon ${size}px exists: ${iconPath}`);
    else fail(`Missing icon ${size}px: ${iconPath}`);
  }
  for (const [size, iconPath] of Object.entries((manifest.action && manifest.action.default_icon) || {})) {
    if (existsExt(iconPath)) pass(`Toolbar icon ${size}px exists: ${iconPath}`);
    else fail(`Missing toolbar icon ${size}px: ${iconPath}`);
  }

  // Validate action popup & options page
  if (manifest.action && existsExt(manifest.action.default_popup)) {
    pass(`Popup HTML exists: ${manifest.action.default_popup}`);
  } else {
    fail('Missing action.default_popup');
  }
  if (manifest.options_ui && existsExt(manifest.options_ui.page)) {
    pass(`Options HTML exists: ${manifest.options_ui.page}`);
  } else {
    fail('Missing options_ui.page');
  }

  // Validate content scripts
  for (const cs of manifest.content_scripts || []) {
    for (const jsFile of cs.js || []) {
      if (existsExt(jsFile)) pass(`Content script exists: ${jsFile}`);
      else fail(`Missing content script: ${jsFile}`);
    }
  }

  // Validate web_accessible_resources
  for (const war of manifest.web_accessible_resources || []) {
    for (const resPath of war.resources || []) {
      if (existsExt(resPath)) pass(`Web accessible resource exists: ${resPath}`);
      else fail(`Missing web accessible resource: ${resPath}`);
    }
  }

  // Validate CSP
  const csp = manifest.content_security_policy && manifest.content_security_policy.extension_pages;
  if (csp && csp.includes("script-src 'self'") && !csp.includes('unsafe-eval') && !csp.includes('unsafe-inline')) {
    pass(`Strict CSP verified: ${csp}`);
  } else {
    fail(`CSP too weak or missing: ${csp}`);
  }
} catch (err) {
  fail(`manifest.json error: ${err.message}`);
}

// 2. JS Syntax Checks
console.log('\n[2] JavaScript Syntax Checks (node --check)');
const jsFiles = collectFiles(EXT_DIR, ['.js']);
for (const file of jsFiles) {
  const rel = path.relative(ROOT, file);
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    pass(`Syntax OK: ${rel}`);
  } catch (err) {
    fail(`Syntax error in ${rel}: ${err.stderr ? err.stderr.toString().trim() : err.message}`);
  }
}

// 3. CSS Brace Balance & Hygiene
console.log('\n[3] CSS Balance & External Resource Audit');
const cssFiles = collectFiles(EXT_DIR, ['.css']);
for (const file of cssFiles) {
  const rel = path.relative(ROOT, file);
  const text = fs.readFileSync(file, 'utf8');
  const opens = (text.match(/\{/g) || []).length;
  const closes = (text.match(/\}/g) || []).length;
  if (opens === closes && opens > 0) pass(`CSS braces balanced (${opens}): ${rel}`);
  else fail(`CSS brace mismatch (${opens} open / ${closes} close): ${rel}`);
}

// 4. Zero External Runtime Dependencies & HTML asset link checks
console.log('\n[4] HTML Asset Links & Zero-CDN Privacy Audit');
const htmlFiles = [...collectFiles(EXT_DIR, ['.html']), path.join(ROOT, 'tests/test-bench.html')];
for (const file of htmlFiles) {
  const rel = path.relative(ROOT, file);
  const text = fs.readFileSync(file, 'utf8');
  const dir = path.dirname(file);

  if (/https?:\/\//i.test(text.replace(/xmlns=["']http:\/\/www\.w3\.org\/2000\/svg["']/gi, ''))) {
    fail(`External HTTP/HTTPS reference found in ${rel}`);
  } else {
    pass(`Zero external URLs in ${rel}`);
  }

  // Check local script src & link href & img src
  const refRegex = /(?:src|href)=["']([^"'#]+)["']/gi;
  let match;
  while ((match = refRegex.exec(text)) !== null) {
    const ref = match[1];
    if (ref.startsWith('data:') || ref.startsWith('mailto:') || ref.startsWith('javascript:')) continue;
    const target = path.resolve(dir, ref);
    if (!fs.existsSync(target)) {
      fail(`Broken local reference "${ref}" in ${rel}`);
    }
  }
  pass(`All local asset references resolve in ${rel}`);
}

// 5. EN / AR Localization Key Parity
console.log('\n[5] Localization Parity (en.json <-> ar.json)');
try {
  const en = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'locales/en.json'), 'utf8'));
  const ar = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'locales/ar.json'), 'utf8'));
  const enKeys = new Set(flattenKeys(en));
  const arKeys = new Set(flattenKeys(ar));
  const missingInAr = [...enKeys].filter((k) => !arKeys.has(k));
  const missingInEn = [...arKeys].filter((k) => !enKeys.has(k));
  if (missingInAr.length === 0 && missingInEn.length === 0) {
    pass(`Perfect i18n parity (${enKeys.size} keys in EN and AR)`);
  } else {
    if (missingInAr.length) fail(`Missing in ar.json: ${missingInAr.join(', ')}`);
    if (missingInEn.length) fail(`Missing in en.json: ${missingInEn.join(', ')}`);
  }
} catch (err) {
  fail(`Localization error: ${err.message}`);
}

// 6. Core Logic Unit Tests (config.js + color-math.js)
console.log('\n[6] Core Logic & WCAG Contrast Unit Tests');
try {
  const sandbox = { globalThis: {}, console, URL, Date, Math, Set, Map, JSON, Promise, Number, Object, Array, RegExp, String, Boolean, parseInt, parseFloat, isNaN };
  sandbox.window = sandbox.globalThis;
  sandbox.self = sandbox.globalThis;
  vm.createContext(sandbox);

  vm.runInContext(fs.readFileSync(path.join(EXT_DIR, 'shared/config.js'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(path.join(EXT_DIR, 'content/color-math.js'), 'utf8'), sandbox);

  const Config = sandbox.globalThis.NoirFlowConfig;
  const Color = sandbox.globalThis.NoirFlowColor;

  // Test hostname normalization & restricted URL detection
  if (Config.normalizeHostname('https://www.GitHub.com/user/repo') === 'github.com') {
    pass('normalizeHostname strips www and path cleanly');
  } else fail('normalizeHostname failed');

  if (Config.isRestrictedUrl('about:blank') && Config.isRestrictedUrl('safari-extension://abc') && Config.isRestrictedUrl('https://example.com/doc.pdf') && !Config.isRestrictedUrl('https://example.com/article')) {
    pass('isRestrictedUrl handles blank, safari-extension, PDF, and normal URLs');
  } else fail('isRestrictedUrl failed');

  // Test overnight schedule logic (20:00 -> 07:00)
  const night = new Date(2026, 0, 1, 22, 30);
  const earlyMorning = new Date(2026, 0, 1, 5, 15);
  const midday = new Date(2026, 0, 1, 13, 0);
  if (Config.isWithinSchedule('20:00', '07:00', night) && Config.isWithinSchedule('20:00', '07:00', earlyMorning) && !Config.isWithinSchedule('20:00', '07:00', midday)) {
    pass('isWithinSchedule handles overnight ranges accurately');
  } else fail('isWithinSchedule failed');

  // Test all built-in themes meet WCAG AA (>= 4.5:1)
  for (const [id, theme] of Object.entries(Config.BUILTIN_THEMES)) {
    const bg = Color.parseColor(theme.bg);
    const surface = Color.parseColor(theme.surface);
    const text = Color.parseColor(theme.text);
    const accent = Color.parseColor(theme.accent);
    const rBg = Color.contrastRatio(text, bg);
    const rSurf = Color.contrastRatio(text, surface);
    const rAcc = Color.contrastRatio(accent, bg);
    if (rBg >= 4.5 && rSurf >= 4.5 && rAcc >= 4.5) {
      pass(`Theme "${id}" WCAG AA pass (bg=${rBg.toFixed(1)}:1, surf=${rSurf.toFixed(1)}:1, accent=${rAcc.toFixed(1)}:1)`);
    } else {
      fail(`Theme "${id}" contrast below AA (bg=${rBg.toFixed(1)}, surf=${rSurf.toFixed(1)}, accent=${rAcc.toFixed(1)})`);
    }
  }

  // Test ensureContrast raises dark-gray text on dark background to >= 4.5:1
  const lowFg = Color.parseColor('#333333');
  const darkBg = Color.parseColor('#121214');
  const boosted = Color.ensureContrast(lowFg, darkBg, 4.5);
  const ratioAfter = Color.contrastRatio(boosted, darkBg);
  if (ratioAfter >= 4.5) {
    pass(`ensureContrast lifted #333333 on #121214 to ${ratioAfter.toFixed(2)}:1`);
  } else {
    fail(`ensureContrast insufficient: ${ratioAfter.toFixed(2)}:1`);
  }

  // Test brand link hue preservation
  const blueLink = Color.parseColor('#1d4ed8');
  const mappedBlue = Color.mapTextColor(blueLink, darkBg, Color.themeToRgb(Config.BUILTIN_THEMES.charcoal), { isLink: true, minRatio: 4.5 });
  const origH = Color.rgbToHsl(blueLink.r, blueLink.g, blueLink.b).h;
  const newH = Color.rgbToHsl(mappedBlue.r, mappedBlue.g, mappedBlue.b).h;
  if (Math.abs(origH - newH) < 6 && Color.contrastRatio(mappedBlue, darkBg) >= 4.5) {
    pass(`Brand link hue preserved (ΔH=${Math.abs(origH - newH).toFixed(1)}°, contrast=${Color.contrastRatio(mappedBlue, darkBg).toFixed(2)}:1)`);
  } else {
    fail(`Brand link hue/contrast check failed (ΔH=${Math.abs(origH - newH).toFixed(1)}°)`);
  }

  // Test resolveSiteConfig per-site overrides
  const state = Config.normalizeState({
    settings: { globalMode: 'off', activeThemeId: 'charcoal', engine: 'dynamic' },
    sites: { 'example.com': { mode: 'on', themeId: 'oled', engine: 'filter', forceDark: true, imageDimming: 80 } }
  });
  const eff = Config.resolveSiteConfig(state, 'https://www.example.com/page', false);
  if (eff.enabled && eff.themeId === 'oled' && eff.engine === 'filter' && eff.forceDark && eff.imageDimming === 80) {
    pass('resolveSiteConfig applies per-site overrides accurately');
  } else {
    fail('resolveSiteConfig failed');
  }
} catch (err) {
  fail(`Core logic test exception: ${err.message}`);
}

// 7. Shell script syntax check
console.log('\n[7] Build Script Check');
try {
  execFileSync('bash', ['-n', path.join(ROOT, 'scripts/build-safari.sh')], { stdio: 'pipe' });
  pass('scripts/build-safari.sh shell syntax valid');
} catch (err) {
  fail(`scripts/build-safari.sh syntax error: ${err.message}`);
}

// 8. Swift syntax check (if swiftc available)
console.log('\n[8] Swift Host App Check');
const swiftFiles = collectFiles(path.join(ROOT, 'macos-app/Sources'), ['.swift']);
for (const sf of swiftFiles) {
  const rel = path.relative(ROOT, sf);
  try {
    execFileSync('swiftc', ['-parse', sf], { stdio: 'pipe' });
    pass(`Swift parse OK: ${rel}`);
  } catch (err) {
    fail(`Swift parse error in ${rel}: ${err.stderr ? err.stderr.toString().trim() : err.message}`);
  }
}

// 9. Cross-browser build script syntax check
console.log('\n[9] Cross-Browser Build Script & Dist Package Checks');
try {
  execFileSync(process.execPath, ['--check', path.join(ROOT, 'scripts/build-browsers.mjs')], { stdio: 'pipe' });
  pass('Syntax OK: scripts/build-browsers.mjs');
} catch (err) {
  fail(`Syntax error in scripts/build-browsers.mjs: ${err.stderr ? err.stderr.toString().trim() : err.message}`);
}

// Check `globalThis.browser` compatibility alias presence in core scripts
for (const rel of [
  'extension/shared/config.js',
  'extension/background/service-worker.js',
  'extension/popup/popup.js',
  'extension/options/options.js'
]) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  if (src.includes('globalThis.browser') && src.includes('globalThis.chrome')) {
    pass(`Browser namespace alias present: ${rel}`);
  } else {
    fail(`Missing globalThis.browser alias: ${rel}`);
  }
}

// Ensure zero dynamic innerHTML assignments across popup, options, and content scripts
for (const relDir of ['extension/popup', 'extension/options', 'extension/content', 'extension/background', 'extension/shared']) {
  for (const file of collectFiles(path.join(ROOT, relDir), ['.js'])) {
    const src = fs.readFileSync(file, 'utf8');
    if (/\b(?:innerHTML|outerHTML|insertAdjacentHTML|document\.write)\b/.test(src)) {
      fail(`Unsafe HTML sink detected in ${path.relative(ROOT, file)}`);
    }
  }
}
pass('Zero innerHTML / outerHTML / insertAdjacentHTML / document.write sinks in extension/');

function listZipEntries(zipPath) {
  const buf = fs.readFileSync(zipPath);
  // Locate End of Central Directory record (EOCD)
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('ZIP EOCD signature not found');
  }
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const entries = [];
  let cursor = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (buf.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error('Invalid ZIP central directory header');
    }
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const name = buf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    entries.push(name);
    cursor += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

const requireDist = process.argv.includes('--require-dist');
const chromiumManifestPath = path.join(ROOT, 'dist/chromium/manifest.json');
const firefoxManifestPath = path.join(ROOT, 'dist/firefox/manifest.json');
const chromiumZipPath = path.join(ROOT, 'dist/NoirFlow-chromium.zip');
const firefoxZipPath = path.join(ROOT, 'dist/NoirFlow-firefox.zip');
const hasAnyDist =
  fs.existsSync(chromiumManifestPath) ||
  fs.existsSync(firefoxManifestPath) ||
  fs.existsSync(chromiumZipPath) ||
  fs.existsSync(firefoxZipPath);

if (requireDist || hasAnyDist) {
  // Chromium manifest validation
  try {
    const cm = JSON.parse(fs.readFileSync(chromiumManifestPath, 'utf8'));
    if (cm.manifest_version === 3) pass('dist/chromium/manifest.json is MV3');
    else fail(`dist/chromium manifest_version expected 3, got ${cm.manifest_version}`);

    const cBg = cm.background || {};
    if (cBg.service_worker === 'background/service-worker.js' && !('scripts' in cBg)) {
      pass('dist/chromium uses background.service_worker only');
    } else {
      fail(`dist/chromium invalid background config: ${JSON.stringify(cBg)}`);
    }

    if (!('browser_specific_settings' in cm)) {
      pass('dist/chromium omits browser_specific_settings');
    } else {
      fail('dist/chromium must not contain browser_specific_settings');
    }
  } catch (err) {
    fail(`dist/chromium/manifest.json check failed: ${err.message}`);
  }

  // Firefox manifest validation
  try {
    const fm = JSON.parse(fs.readFileSync(firefoxManifestPath, 'utf8'));
    if (fm.manifest_version === 3) pass('dist/firefox/manifest.json is MV3');
    else fail(`dist/firefox manifest_version expected 3, got ${fm.manifest_version}`);

    const fBg = fm.background || {};
    if (Array.isArray(fBg.scripts) && fBg.scripts.includes('background/service-worker.js') && !('service_worker' in fBg)) {
      pass(`dist/firefox uses background.scripts only (${fBg.scripts.join(', ')})`);
    } else {
      fail(`dist/firefox invalid background config: ${JSON.stringify(fBg)}`);
    }

    for (const scriptRel of fBg.scripts || []) {
      if (!fs.existsSync(path.join(ROOT, 'dist/firefox', scriptRel))) {
        fail(`dist/firefox missing background script: ${scriptRel}`);
      }
    }

    const gecko = fm.browser_specific_settings && fm.browser_specific_settings.gecko;
    if (gecko && typeof gecko.id === 'string' && gecko.id.includes('@')) {
      pass(`dist/firefox gecko.id valid: ${gecko.id}`);
    } else {
      fail('dist/firefox missing valid browser_specific_settings.gecko.id');
    }

    const requiredData =
      gecko &&
      gecko.data_collection_permissions &&
      Array.isArray(gecko.data_collection_permissions.required)
        ? gecko.data_collection_permissions.required
        : [];
    if (requiredData.includes('none')) {
      pass('dist/firefox data_collection_permissions.required includes "none"');
    } else {
      fail('dist/firefox missing data_collection_permissions.required: ["none"]');
    }

    const geckoAndroid = fm.browser_specific_settings && fm.browser_specific_settings.gecko_android;
    if (geckoAndroid && geckoAndroid.strict_min_version) {
      pass(`dist/firefox gecko_android.strict_min_version set: ${geckoAndroid.strict_min_version}`);
    } else {
      warn('dist/firefox gecko_android.strict_min_version not set');
    }
  } catch (err) {
    fail(`dist/firefox/manifest.json check failed: ${err.message}`);
  }

  // ZIP archive root checks
  for (const [label, zipPath] of [
    ['NoirFlow-chromium.zip', chromiumZipPath],
    ['NoirFlow-firefox.zip', firefoxZipPath]
  ]) {
    try {
      if (!fs.existsSync(zipPath)) {
        fail(`Missing archive: ${path.relative(ROOT, zipPath)}`);
        continue;
      }
      const entries = listZipEntries(zipPath);
      if (entries.includes('manifest.json') && !entries.some((e) => e.endsWith('/manifest.json') && e !== 'manifest.json')) {
        pass(`${label} contains manifest.json at archive root (${entries.length} entries)`);
      } else {
        fail(`${label} does not have manifest.json solely at archive root`);
      }
    } catch (err) {
      fail(`${label} archive validation failed: ${err.message}`);
    }
  }
} else {
  warn('dist/chromium and dist/firefox not built yet (run node scripts/build-browsers.mjs; use --require-dist in CI)');
}

console.log('\n================================================');
console.log(`Passed: ${passed} | Failed: ${failed} | Warnings: ${warnings.length}`);
console.log('================================================\n');

process.exit(failed > 0 ? 1 : 0);
