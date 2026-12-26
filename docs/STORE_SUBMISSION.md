# NoirFlow — Store Submission Handbook

Exact, copy-paste-ready fields for submitting **NoirFlow v1.0.0** to:
1. **Microsoft Edge Add-ons** (Partner Center)
2. **Mozilla Firefox Add-ons** (AMO Developer Hub — Listed channel)

> **Locale note:** NoirFlow ships custom runtime translation bundles in `extension/locales/en.json` and `extension/locales/ar.json` (not a WebExtension `_locales/` directory). Partner Center and AMO will **not** auto-detect listing languages from the manifest—select **English** manually as your primary listing language, and optionally add **Arabic** as a second listing.

---

## A. Microsoft Edge Add-ons (Partner Center)

### 1. Account Setup Reminders
- Register with a **personal Microsoft Account** (not a work or school account).
- Choose **Individual** account type and your real **country/region** carefully—both choices are permanent.
- **Publisher display name** (`<= 50` chars):

```text
abdulrhmanpromax
```

### 2. Package to Upload
- **File:** `dist/NoirFlow-chromium.zip`
- Verified clean MV3 package: `background.service_worker` only, no `background.scripts`, no `update_url`, no `browser_specific_settings`, zero minified/obfuscated files, `manifest.json` at archive root, zero `store-assets/` or `docs/` files bundled inside.

### 3. Privacy & Permissions Tab

#### Single Purpose Description
```text
NoirFlow transforms light web pages into customizable, high-contrast dark themes locally in the browser with per-site rules and native dark-mode detection.
```

#### Permission Justifications (Exact keys from `dist/chromium/manifest.json`)

- **`storage`**
```text
Saves user preferences (operating mode, default theme, rendering engine, schedule window, contrast, brightness, image dimming, interface language, native dark-mode detection toggle, and logo-rescue toggle), custom theme colors, and per-site rules strictly locally via storage.local. No data leaves the device.
```

- **`tabs`**
```text
Reads the active tab hostname to display and apply the matching per-site rule, updates the toolbar icon and badge state when switching or reloading tabs, broadcasts live setting changes to open tabs, and opens the extension settings page tab when the user clicks Settings.
```

- **`activeTab`**
```text
Allows temporary interaction with the currently active tab when the user clicks the NoirFlow toolbar popup or presses the toggle shortcut (Alt+Shift+D).
```

- **`scripting`**
```text
Declared in Manifest V3 alongside tab management for extension page-context compatibility. NoirFlow does not download, evaluate, or inject any remote scripts.
```

- **`alarms`**
```text
Runs a lightweight local 1-minute alarm (noirflow-schedule-tick) only when the user enables Scheduled mode so open tabs switch automatically between the configured start and end times.
```

- **`host_permissions` (`<all_urls>`)**
```text
Required so NoirFlow's locally bundled content scripts can detect native dark themes on visited websites and apply the user's chosen dark-mode styles directly in the browser. Zero browsing data, page content, or identifiers are collected or transmitted.
```

#### Remote Code
- Answer: **`No, I am not using remote code`**

#### Data Usage Certification Summary
- Check **none** of the data collection boxes (NoirFlow collects, transmits, sells, and shares zero personal data, browsing history, page content, cookies, or telemetry).
- Confirm all three certification disclosures (no selling/transferring outside approved use cases, no creditworthiness/lending use, 100% local processing).

#### Privacy Policy URL
```text
https://github.com/abdulrhmanpromax/NoirFlow/blob/main/PRIVACY.md
```

---

### 4. Store Listings Tab

#### Primary Listing Language
- **English (United States)**

#### Full Description — English (250–10,000 characters)
```text
NoirFlow is a fast, lightweight, privacy-first dark mode extension that turns bright websites into comfortable, high-contrast dark themes — completely locally on your device.

Designed for clarity and zero glare, NoirFlow runs at document_start to eliminate blinding white flashes before a page finishes painting, while preserving photos, videos, and brand link hues.

Key Features
• Zero-Flash Pre-Paint Shield: Applies your dark background instantly before the first paint to prevent bright flashes when opening or switching pages.
• Smart Native Dark Mode Detection: Automatically detects websites that already ship a native dark theme and steps aside to prevent double-darkening (with a one-click per-site Force Dark override when needed).
• Dual Rendering Engines: Choose Smart Dynamic (semantic CSS stylesheet and DOM elevation engine with WCAG AA contrast checks) or Safe Filter (GPU-friendly inverted filter fallback for canvas-heavy web apps).
• Four Built-In Themes + Custom Editor: Switch between Noir Charcoal, Pure Black (OLED), Midnight Dim, and Warm Sepia, or craft your own palette with a live WCAG contrast ratio readout.
• Media & Logo Protection: Keeps photos and videos natural with configurable image dimming, optional brighten-on-hover, and automatic rescue for dark transparent logos and monochrome header icons.
• Per-Website Rules & Live Sync: Set Auto, On, or Off behavior, pick a different theme or engine per hostname, and toggle any site instantly with Alt+Shift+D.
• Scheduling & Backup: Follow your system appearance, run on a custom night schedule, and export or import all rules as JSON anytime.
• Full English (LTR) & Arabic (RTL) Support: Switch interface languages live using locally bundled translations.

Privacy First
NoirFlow contains zero telemetry, zero analytics, zero ads, zero external network requests, and zero third-party dependencies. All preferences and per-site rules stay 100% inside local browser storage.

Open Source
Released under the MIT License. Report bugs or request features on GitHub:
https://github.com/abdulrhmanpromax/NoirFlow/issues
```

#### Optional Second Listing Language — Arabic (250–10,000 characters)
```text
NoirFlow إضافة سريعة وخفيفة ومفتوحة المصدر للوضع الداكن، تحوّل المواقع الساطعة إلى واجهات داكنة مريحة للعين وعالية التباين — محلياً بالكامل على جهازك دون أي خوادم خارجية.

تبدأ NoirFlow عملها في لحظة تحميل الصفحة لمنع الوميض الأبيض المزعج، مع الحفاظ التام على وضوح الصور والفيديوهات وتدرج ألوان الروابط والشعارات.

أبرز المزايا
• حماية فورية من الوميض الأبيض: تُطبَّق الخلفية الداكنة قبل أول رسم للصفحة لتجربة تصفح مريحة ليلاً.
• كشف ذكي للوضع الداكن الأصلي: تتعرف الإضافة تلقائياً على المواقع التي تدعم الوضع الداكن وتتوقف عليها لمنع التعتيم المزدوج، مع خيار فرض الوضع الداكن لكل موقع عند الحاجة.
• محركا عرض مزدوجان: اختر المحرك الديناميكي الذكي (تحليل دلالي للأنماط وطبقات السطوح مع تباين WCAG AA) أو محرك الفلتر الآمن الخفيف للتطبيقات المعتمدة على Canvas.
• أربع سمات مدمجة ومحرر مخصص: فحمي داكن، أسود نقي (OLED)، منتصف الليل، وسيبيا دافئة، بالإضافة إلى محرر ألوان مع قياس فوري لنسبة التباين.
• حماية الوسائط وإنقاذ الشعارات: تعتيم اختياري للصور مع إضاءتها عند التمرير، وتعزيز الشعارات الداكنة الشفافة والأيقونات الأحادية في الترويسات.
• قواعد لكل موقع واختصار فوري: خصّص الوضع والسمة والمحرك لكل نطاق، وبدّل الحالة فوراً بالاختصار Alt+Shift+D.
• الجدولة والنسخ الاحتياطي: اتبع مظهر النظام أو فعّل الوضع الداكن تلقائياً خلال ساعات الليل، مع تصدير واستيراد القواعد بصيغة JSON.
• دعم كامل للعربية (RTL) والإنجليزية (LTR) من ملفات ترجمة محلية بالكامل.

الخصوصية أولاً
صفر تتبّع، صفر تحليلات، صفر إعلانات، وصفر طلبات شبكة خارجية. تبقى جميع إعداداتك وقواعد مواقعك محلية بنسبة 100% داخل تخزين المتصفح.
```

#### Search Terms (7 terms max, each <= 30 chars, <= 21 words total)
Enter one per line:
```text
dark mode
dark theme
night mode
oled black
per-site themes
eye comfort
arabic rtl
```

#### Store Assets to Upload
- **Extension Logo (300×300 PNG):** `store-assets/edge-logo-300x300.png`
- **Small Promotional Tile (440×280 PNG):** `store-assets/promo-small-440x280.png`
- **Large Promotional Tile (1400×560 PNG):** `store-assets/promo-large-1400x560.png`
- **Screenshots (1280×800 PNG, upload up to 6):**
  1. `store-assets/screenshot-1-before-after-1280x800.png`
  2. `store-assets/screenshot-2-themes-1280x800.png`
  3. `store-assets/screenshot-3-popup-controls-1280x800.png`
  4. `store-assets/screenshot-4-arabic-rtl-1280x800.png`

#### Website / Support Links
- **Homepage / Website URL:** `https://github.com/abdulrhmanpromax/NoirFlow`
- **Support Contact URL:** `https://github.com/abdulrhmanpromax/NoirFlow/issues`

---

### 5. Certification Notes (strictly <= 2,000 characters)
```text
NoirFlow requires no account, login, API key, or external service. All code runs 100% locally with zero remote requests.

Quick verification steps:
1. Open any light-themed webpage (for example, https://example.com or a Wikipedia article). Notice NoirFlow applies dark styling without flashing white when global mode is set to On or Auto (with system dark mode enabled).
2. Click the NoirFlow toolbar icon (or press Alt+Shift+D) to toggle dark mode on/off for the active website immediately.
3. Switch between the four built-in themes (Noir Charcoal, Pure Black, Midnight Dim, Warm Sepia) and toggle between Smart Dynamic and Safe Filter engines in the popup.
4. Click the AR/EN button in the popup footer to verify instant RTL Arabic / LTR English switching (loaded strictly from bundled locales/*.json via runtime.getURL).
5. Open a website that already ships a native dark theme (for example, GitHub in dark mode) to confirm NoirFlow detects it and steps aside automatically unless "Force Dark" is toggled on.
6. Click Settings in the popup to inspect the Options dashboard (Schedule mode, Custom Theme Editor with live WCAG contrast readout, Per-Website Rules table, and JSON Export/Import).
```

### 6. Optional Future Automation (Partner Center Publish API v1.1)
After your first submission is manually approved in Partner Center, you can automate future updates via **Partner Center → Developer settings → Publish API**, create API credentials (Product ID, Client ID, and API Key), store them as GitHub Actions repository secrets, and upload `dist/NoirFlow-chromium.zip` using the Microsoft Edge Add-ons Publish API v1.1 (`POST /v1/products/{productID}/submissions/draft/package` followed by `POST /v1/products/{productID}/submissions`).

---

## B. Mozilla Firefox Add-ons (AMO Developer Hub — Listed)

### 1. Submission Method & Channel
- **Important:** Submit the **first Listed version directly through the AMO Developer Hub UI** (`https://addons.mozilla.org/developers/addon/submit/distribution`) so you can configure the listing name, summary, description, categories, tags, license, icons, and screenshots properly.
- Do **not** rely on `web-ext sign --channel=unlisted` automation for this submission due to known AMO API issues and because this extension is intended for the **Listed** (publicly searchable, permanently installable) channel.
- **Channel:** `On this site` (**Listed**)
- **Package to upload:** `dist/NoirFlow-firefox.zip`
- Verified MV3 config: `background.scripts` only (`["shared/config.js", "background/service-worker.js"]`), `gecko.id = "noirflow@abdulrhmanpromax.dev"`, `gecko.strict_min_version = "140.0"`, `gecko.data_collection_permissions.required = ["none"]`, `gecko_android.strict_min_version = "142.0"`.

### 2. Version Notes / Notes for Reviewer
```text
NoirFlow v1.0.0 is built from plain, human-readable, unminified JavaScript, CSS, and HTML files with zero build transpilation, zero bundlers, zero external npm runtime dependencies, and zero remote code. A separate source-code archive is therefore not required.

Note on background scripts: Firefox MV3 runs background scripts in an event page without importScripts(), so dist/firefox/manifest.json loads shared/config.js immediately before background/service-worker.js.

The only fetch() call in the package (shared/i18n.js) loads bundled translation files (locales/en.json and locales/ar.json) via runtime.getURL(). No external network requests are made.

Quick test steps:
1. Open any light webpage (e.g., https://example.com) and click the NoirFlow toolbar icon or press Alt+Shift+D to toggle dark mode.
2. Switch built-in themes (Noir Charcoal, Pure Black, Midnight Dim, Warm Sepia) and rendering engines (Smart Dynamic vs. Safe Filter).
3. Click AR/EN in the popup footer to verify instant RTL/LTR switching.
4. Click Settings to test Scheduled mode, Custom Theme Editor, Per-Website Rules, and JSON Import/Export.
5. Open a site with native dark mode enabled to verify automatic detection and the optional Force Dark override.
```

### 3. Summary (strictly <= 250 characters)
```text
Zero-flash adaptive dark mode with WCAG AA contrast, 4 built-in themes, per-site rules, native dark detection, and English/Arabic RTL support. 100% local.
```

### 4. Description (AMO-Supported HTML)
```html
<p><strong>NoirFlow</strong> turns bright websites into comfortable, high-contrast dark themes — 100% locally in Firefox with zero tracking, zero ads, and zero external requests.</p>

<p><strong>Key Features</strong></p>
<ul>
  <li><strong>Zero-Flash Pre-Paint Shield:</strong> Applies your dark background at <code>document_start</code> before first paint to prevent bright white flashes.</li>
  <li><strong>Smart Native Dark Detection:</strong> Automatically steps aside on sites that already ship a dark theme, with a one-click per-site <em>Force Dark</em> override.</li>
  <li><strong>Dual Rendering Engines:</strong> Choose <em>Smart Dynamic</em> (semantic CSS and surface elevation with WCAG AA contrast checks) or <em>Safe Filter</em> (lightweight inverted filter fallback).</li>
  <li><strong>4 Built-In Themes + Custom Editor:</strong> Noir Charcoal, Pure Black (OLED), Midnight Dim, and Warm Sepia, plus a live custom theme editor with WCAG contrast readout.</li>
  <li><strong>Media &amp; Logo Protection:</strong> Configurable image dimming, hover-to-brighten, and automatic rescue for dark transparent logos and monochrome icons.</li>
  <li><strong>Per-Site Rules &amp; Shortcut:</strong> Configure mode, theme, and engine per hostname and toggle instantly with <code>Alt+Shift+D</code>.</li>
  <li><strong>Scheduling &amp; JSON Backup:</strong> Follow system appearance or schedule dark mode at night, and export/import settings anytime.</li>
  <li><strong>English (LTR) &amp; Arabic (RTL):</strong> Live switching using locally bundled translation files.</li>
</ul>

<p><strong>Privacy First:</strong> Zero telemetry, zero analytics, zero remote code, and zero third-party dependencies. All preferences remain in local extension storage.</p>

<p><strong>بالعربية:</strong> إضافة مجانية ومفتوحة المصدر للوضع الداكن التكيّفي بدون وميض أبيض أو تتبّع، تدعم 4 سمات وقواعد مخصصة لكل موقع وواجهة عربية (RTL) وإنجليزية (LTR) بالكامل.</p>
```

### 5. Categories, Tags, License & Links
- **Categories (Firefox):** `Appearance` and `Privacy & Security` (avoid `Other`).
- **Tags (choose up to 20 from AMO's valid tags):** `dark mode`, `theme`, `privacy`, `accessibility`, `eye care`, `open source`
- **License:** `MIT` (matches `LICENSE` in repository root)
- **Homepage URL:** `https://github.com/abdulrhmanpromax/NoirFlow`
- **Support URL:** `https://github.com/abdulrhmanpromax/NoirFlow/issues`
- **Support Email:** Enter your own monitored contact email address in the Developer Hub form (leave private if preferred).

### 6. Privacy Policy Field (AMO Text + URL)
- **Privacy Policy URL:** `https://github.com/abdulrhmanpromax/NoirFlow/blob/main/PRIVACY.md`
- **Privacy Policy Summary Text (if pasting directly into AMO):**
```text
NoirFlow operates 100% locally in your browser. It does not collect, sell, share, or transmit any personal data, browsing history, page contents, cookies, or usage analytics. Preferences, custom theme colors, and per-site rules are stored locally in extension storage (storage.local), and a minimal per-origin pre-paint cache (theme colors and enabled flags only) is stored in window.localStorage to prevent white flashes. The only fetch() call loads bundled local translation JSON files (locales/en.json and locales/ar.json). Full bilingual policy: https://github.com/abdulrhmanpromax/NoirFlow/blob/main/PRIVACY.md
```

### 7. Required Store Assets (AMO)
- **Add-on Icon (128×128 PNG):** `store-assets/amo-icon-128x128.png`
- **Screenshots (1280×800 PNG, 1.6:1 aspect ratio):**
  1. `store-assets/screenshot-1-before-after-1280x800.png`
  2. `store-assets/screenshot-2-themes-1280x800.png`
  3. `store-assets/screenshot-3-popup-controls-1280x800.png`
  4. `store-assets/screenshot-4-arabic-rtl-1280x800.png`
