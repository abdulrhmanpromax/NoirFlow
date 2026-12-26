# NoirFlow

A zero-dependency, privacy-first **macOS Safari Web Extension (Manifest V3)** that brings an automatic, customizable dark mode to the web with full **English (LTR)** and **Arabic (RTL)** localization.

## Features

- **Zero-Flash Pre-Paint Shield**: Runs at `document_start` to prevent white flashes before the first paint.
- **Smart Native Dark Detection**: Automatically skips websites that already provide a native dark theme (with a manual per-site override).
- **Dual Rendering Engine**: Semantic dynamic CSS engine (default) with WCAG AA contrast checks, surface elevation layering, media protection, and dark logo rescue — plus a safe filter fallback engine.
- **Live SPA & Shadow DOM Support**: Batched `MutationObserver`, navigation hooks, and open Shadow DOM handling with live toggle (`⌥⇧D` / `Alt+Shift+D`).
- **Built-in Themes & Per-Site Rules**: Charcoal, Pure Black (OLED), Midnight Dim, Warm Sepia Dark, custom theme editor, scheduling, and JSON import/export.
- **100% Local & Privacy-First**: Zero external CDNs, no telemetry, strict CSP.

## Install Pre-Built App (macOS)

1. Download `NoirFlow-macOS.zip` from the latest **Releases** (or **Actions** artifacts).
2. Unzip and move `NoirFlow.app` to `/Applications/`.
3. Remove macOS quarantine for the unsigned/ad-hoc signed build:

 xattr -cr /Applications/NoirFlow.app

4. Open Safari → **Settings → Advanced** → enable **Show features for web developers**.
5. Open **Develop → Allow Unsigned Extensions**.
6. Open Safari → **Settings → Extensions** → enable **NoirFlow** and select **Always Allow on Every Website**.

## Build Locally (Requires Xcode)

 node scripts/verify.mjs
 ./scripts/build-safari.sh --unsigned

To sign with your own Apple ID / Personal Team:

 ./scripts/build-safari.sh --team YOUR_TEAM_ID

## Project Structure

- `config/app.config.json` — Single-source app metadata & defaults
- `extension/` — Safari MV3 Web Extension (`en`/`ar` locales, dual engines, popup & options UI)
- `macos-app/` — Native SwiftUI macOS host app
- `scripts/` — Build automation, icon generator, and automated verification suite
- `tests/test-bench.html` — Local verification page for dark mode edge cases

## License

Released under the [MIT License](LICENSE).

---

## نبذة بالعربية

إضافة مفتوحة المصدر لمتصفح **Safari على macOS** (معيار Manifest V3) توفّر وضعاً داكناً تلقائياً وقابلاً للتخصيص لكل موقع بدون تتبّع أو اعتماد على أي خوادم خارجية، وتدعم الواجهة العربية (**RTL**) والإنجليزية (**LTR**) بالكامل مع اختصار التبديل السريع `⌥⇧D`.

طريقة التثبيت المختصرة: حمّل `NoirFlow-macOS.zip` من قسم **Releases**، وانقل التطبيق إلى مجلد **Applications**، ثم نفّذ أمر `xattr -cr /Applications/NoirFlow.app`، وفعّل **Allow Unsigned Extensions** من قائمة **Develop** في سفاري، ثم فعّل **NoirFlow** من إعدادات الإضافات واختر **السماح دائماً على كل موقع**.
