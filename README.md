<div align="center">

<img src="https://raw.githubusercontent.com/abdulrhmanpromax/NoirFlow/main/extension/icons/icon-128.png" width="104" alt="NoirFlow icon">

# NoirFlow

**Zero-flash adaptive dark mode for every browser** · **الوضع الليلي التكيفي بدون وميض لكل المتصفحات**

[![Firefox Add-on](https://img.shields.io/amo/v/noirflow?style=for-the-badge&logo=firefoxbrowser&logoColor=white&label=Firefox%20Add-on)](https://addons.mozilla.org/firefox/addon/noirflow/)
[![Users](https://img.shields.io/amo/users/noirflow?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/noirflow/)
[![Rating](https://img.shields.io/amo/stars/noirflow?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/noirflow/)
[![Release](https://img.shields.io/github/v/release/abdulrhmanpromax/NoirFlow?style=for-the-badge&logo=github&logoColor=white)](https://github.com/abdulrhmanpromax/NoirFlow/releases)
[![Downloads](https://img.shields.io/github/downloads/abdulrhmanpromax/NoirFlow/total?style=for-the-badge&logo=github&logoColor=white)](https://github.com/abdulrhmanpromax/NoirFlow/releases)
[![License](https://img.shields.io/github/license/abdulrhmanpromax/NoirFlow?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](LICENSE)


### صفحة المشروع · Project page

[![Website](https://img.shields.io/badge/Website-abdulrhmanpromax.github.io-0f172a?style=for-the-badge&logo=googlechrome&logoColor=white)](https://abdulrhmanpromax.github.io/apps/noirflow/)
[![Firefox Add-ons](https://img.shields.io/badge/Firefox%20Add--ons-Install-FF7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/noirflow/)

<img src="https://raw.githubusercontent.com/abdulrhmanpromax/NoirFlow/main/store-assets/promo-large-1400x560.png" width="100%" alt="NoirFlow — adaptive dark mode">

### Install now · ثبّت الآن

[![Get it for Firefox](https://img.shields.io/badge/Get%20it%20for-Firefox-FF7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/noirflow/)
[![Chrome .zip](https://img.shields.io/badge/Chrome%20%C2%B7%20Edge%20%C2%B7%20Brave-Download%20.zip-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://github.com/abdulrhmanpromax/NoirFlow/releases/latest/download/NoirFlow-chromium.zip)
[![Safari .zip](https://img.shields.io/badge/Safari%20macOS-Download%20.zip-000000?style=for-the-badge&logo=safari&logoColor=white)](https://github.com/abdulrhmanpromax/NoirFlow/releases/latest/download/NoirFlow-macOS.zip)
[![Firefox .zip](https://img.shields.io/badge/Firefox%20(manual)-Download%20.zip-FF7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://github.com/abdulrhmanpromax/NoirFlow/releases/latest/download/NoirFlow-firefox.zip)

<sub>**v1.0.0** · reviewed and signed by Mozilla · Firefox Desktop 140+ / Android 142+ · English + العربية · MIT</sub>

</div>

> **Firefox:** the add-on is published on Mozilla Add-ons — press **Add to Firefox** and it installs permanently in one click.
> **فايرفوكس:** الإضافة منشورة في متجر موزيلا — اضغط **Add to Firefox** وتُثبَّت نهائياً بضغطة واحدة.

## Direct Downloads / التحميل المباشر

| Browser / المتصفح | Download / الرابط المباشر | Quick Install / التثبيت السريع |
| :--- | :--- | :--- |
| **Firefox Add-ons (signed, recommended)** | [addons.mozilla.org/firefox/addon/noirflow](https://addons.mozilla.org/firefox/addon/noirflow/) | **Add to Firefox** → permanent one-click install |
| **Chrome, Dia, Edge, Brave, Opera, Vivaldi** | [NoirFlow-chromium.zip](https://github.com/abdulrhmanpromax/NoirFlow/releases/latest/download/NoirFlow-chromium.zip) | Unzip → `chrome://extensions` → Developer mode → **Load unpacked** |
| **Firefox (Desktop 140+ / Android 142+)** | [NoirFlow-firefox.zip](https://github.com/abdulrhmanpromax/NoirFlow/releases/latest/download/NoirFlow-firefox.zip) | Unzip → `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → `manifest.json` |
| **Safari (macOS)** | [NoirFlow-macOS.zip](https://github.com/abdulrhmanpromax/NoirFlow/releases/latest/download/NoirFlow-macOS.zip) | Unzip → move to `/Applications/` → `xattr -cr /Applications/NoirFlow.app` → Allow Unsigned Extensions |


A zero-dependency, privacy-first **cross-browser Manifest V3 Web Extension** built from a single shared `extension/` source tree for **Chromium browsers** (Chrome, Dia, Edge, Brave, Opera, Vivaldi), **Mozilla Firefox** (Desktop 140+ & Android 142+), and **Apple Safari** (macOS), with full **English (LTR)** and **Arabic (RTL)** localization.

## Features

- **Zero-Flash Pre-Paint Shield**: Runs at `document_start` to prevent white flashes before the first paint.
- **Smart Native Dark Detection**: Automatically skips websites that already provide a native dark theme (with a manual per-site override).
- **Dual Rendering Engine**: Semantic dynamic CSS engine (default) with WCAG AA contrast checks, surface elevation layering, media protection, and dark logo rescue — plus a safe filter fallback engine.
- **Live SPA & Shadow DOM Support**: Batched `MutationObserver`, navigation hooks, and open Shadow DOM handling with live toggle (`⌥⇧D` / `Alt+Shift+D`).
- **Built-in Themes & Per-Site Rules**: Charcoal, Pure Black (OLED), Midnight Dim, Warm Sepia Dark, custom theme editor, scheduling, and JSON import/export.
- **100% Local & Privacy-First**: Zero external CDNs, no telemetry, strict CSP.

## Install

### Chromium Browsers (Chrome, Dia, Edge, Brave, Opera, Vivaldi)

1. Download `NoirFlow-chromium.zip` from **Releases** (or **Actions** artifacts) and unzip it to a permanent folder.
2. Open your browser's extensions page:
   - Chrome / Dia: `chrome://extensions`
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
   - Opera: `opera://extensions`
   - Vivaldi: `vivaldi://extensions`
3. Enable **Developer mode**, click **Load unpacked**, and select the unzipped folder containing `manifest.json` (or `dist/chromium/`).
4. *(Optional for local testing)* Open NoirFlow's **Details** and enable **Allow access to file URLs** to test `tests/test-bench.html`.

### Mozilla Firefox (Desktop 140+ & Android 142+)

1. Download `NoirFlow-firefox.zip` from **Releases** (or **Actions** artifacts).
2. Open `about:debugging#/runtime/this-firefox` in Firefox.
3. Click **Load Temporary Add-on…** and select `NoirFlow-firefox.zip` (or unzip and select `manifest.json` inside `dist/firefox/`).
4. *(Local file note — Firefox 153+)* To test `tests/test-bench.html` via `file://`, enable **Allow access to local files** / file URL access in the extension's settings (or serve `tests/` over HTTP, e.g., `python3 -m http.server`).

### Apple Safari (macOS)

1. Download `NoirFlow-macOS.zip` from the latest **Releases** (or **Actions** artifacts).
2. Unzip and move `NoirFlow.app` to `/Applications/`.
3. Remove macOS quarantine for the unsigned/ad-hoc signed build:

```bash
xattr -cr /Applications/NoirFlow.app
```

4. Open Safari → **Settings → Advanced** → enable **Show features for web developers**.
5. Open **Develop → Allow Unsigned Extensions**.
6. Open Safari → **Settings → Extensions** → enable **NoirFlow** and select **Always Allow on Every Website**.

## Build Locally

Build Chromium and Firefox packages (requires only Node.js, zero npm dependencies):

```bash
node scripts/build-browsers.mjs
node scripts/verify.mjs --require-dist
npx --yes web-ext lint --source-dir dist/firefox
```

Build the macOS Safari app (requires Xcode):

```bash
node scripts/verify.mjs
./scripts/build-safari.sh --unsigned
```

To sign the Safari app with your own Apple ID / Personal Team:

```bash
./scripts/build-safari.sh --team YOUR_TEAM_ID
```

## Project Structure

- `config/app.config.json` — Single-source app metadata & defaults
- `extension/` — Single shared MV3 Web Extension source (`en`/`ar` locales, dual engines, popup & options UI)
- `macos-app/` — Native SwiftUI macOS host app for Safari
- `scripts/build-browsers.mjs` — Zero-dependency packager for Chromium (`dist/chromium/`) and Firefox (`dist/firefox/`)
- `scripts/build-safari.sh` — macOS Safari converter & headless Xcode builder
- `scripts/verify.mjs` — Automated verification suite & cross-browser manifest/ZIP checks
- `tests/test-bench.html` — Local verification page for dark mode edge cases
- `PRIVACY.md` — Bilingual (EN/AR) privacy policy
- `docs/STORE_SUBMISSION.md` — Copy-paste submission guide for Edge Partner Center & Firefox AMO

## Privacy & License

Read the [Privacy Policy](PRIVACY.md) (English & العربية). Released under the [MIT License](LICENSE).

---

## نبذة بالعربية

إضافة مفتوحة المصدر مبنية من مصدر واحد (`extension/`) بمعيار **Manifest V3** بدون أي تبعيات خارجية أو تتبّع، وتدعم **متصفحات Chromium** (Chrome، Dia، Edge، Brave، Opera، Vivaldi)، و**Mozilla Firefox** (سطح المكتب 140+ وAndroid 142+)، و**Apple Safari** على macOS. تدعم الواجهة العربية (**RTL**) والإنجليزية (**LTR**) بالكامل مع اختصار التبديل السريع `⌥⇧D` / `Alt+Shift+D`.

### التثبيت على متصفحات Chromium (Chrome، Dia، Edge، Brave، Opera، Vivaldi)

1. حمّل `NoirFlow-chromium.zip` من قسم **Releases** أو مخرجات **Actions** وفك ضغطه في مجلد دائم.
2. افتح صفحة الإضافات في متصفحك (`chrome://extensions` أو `edge://extensions` أو `brave://extensions` أو `opera://extensions` أو `vivaldi://extensions`).
3. فعّل **وضع المطوّر (Developer mode)**، ثم اضغط **Load unpacked** واختر المجلد الذي يحتوي على `manifest.json`.
4. *(اختياري للاختبار المحلي)* فعّل **Allow access to file URLs** من تفاصيل الإضافة لاختبار `tests/test-bench.html`.

### التثبيت على Mozilla Firefox (سطح المكتب 140+ وAndroid 142+)

1. حمّل `NoirFlow-firefox.zip` من قسم **Releases** أو مخرجات **Actions**.
2. افتح `about:debugging#/runtime/this-firefox` في Firefox.
3. اضغط **Load Temporary Add-on…** واختر ملف `NoirFlow-firefox.zip` (أو فك ضغطه واختر `manifest.json`).
4. *(ملاحظة الملفات المحلية في Firefox 153+)* لاختبار `tests/test-bench.html` عبر بروتوكول `file://`، فعّل صلاحية الوصول للملفات المحلية من إعدادات الإضافة (أو شغّل خادماً محلياً مثل `python3 -m http.server`).

### التثبيت على Apple Safari (macOS)

حمّل `NoirFlow-macOS.zip` من قسم **Releases**، وانقل التطبيق إلى مجلد **Applications**، ثم نفّذ أمر `xattr -cr /Applications/NoirFlow.app`، وفعّل **Allow Unsigned Extensions** من قائمة **Develop** في سفاري، ثم فعّل **NoirFlow** من إعدادات الإضافات واختر **السماح دائماً على كل موقع**.
