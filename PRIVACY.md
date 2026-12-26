# Privacy Policy — NoirFlow

**Effective date:** 2026-12-26  
**Publisher:** abdulrhmanpromax  
**Repository:** https://github.com/abdulrhmanpromax/NoirFlow  
**Support & Privacy Inquiries:** https://github.com/abdulrhmanpromax/NoirFlow/issues

---

## English

### Overview

NoirFlow is a free, open-source, privacy-first dark mode browser extension (Manifest V3). It is designed to operate **100% locally on your device**.

NoirFlow **does not collect, store on external servers, sell, rent, share, or transmit** any personal information, browsing history, page contents, keystrokes, cookies, or usage analytics.

### Data Stored Locally on Your Device

NoirFlow stores only the minimum configuration needed to remember your preferences:

1. **Browser extension local storage (`storage.local`)** — stores:
   - Global preferences (operating mode, default theme, rendering engine, schedule window, contrast, brightness, image dimming, interface language, native dark-mode detection toggle, and logo-rescue toggle).
   - Custom theme colors you create in the theme editor.
   - Per-website rules keyed by hostname (for example, `example.com`) containing only your chosen mode, theme, engine, override flag, and slider values.
2. **Per-origin pre-paint cache (`window.localStorage`, key `__noirflow_shield_cache_v1__`)** — stores only the resolved enabled flag, theme background/text hex colors, native-dark detection flag, force-dark flag, and timestamp so the page does not flash white before `storage.local` finishes loading.

You can inspect, export, import, or delete all stored extension settings at any time from **NoirFlow Settings → Import / Export**, or remove them completely by uninstalling the extension.

### Network Requests, Remote Code & Third Parties

- **Zero external network requests:** NoirFlow contains no analytics SDKs, telemetry endpoints, crash reporters, advertising networks, tracking pixels, or external CDN references.
- The only `fetch()` call in the codebase loads NoirFlow's own locally bundled translation JSON files (`locales/en.json` and `locales/ar.json`) via `runtime.getURL(...)`.
- **Zero remote code:** All JavaScript, CSS, HTML, images, and localization files are bundled directly inside the extension package under a strict Content Security Policy (`script-src 'self'; object-src 'self';`).

### Permissions Explained

Every permission declared in `manifest.json` is used strictly for local dark-mode functionality:

| Permission | Why NoirFlow Needs It |
| --- | --- |
| `storage` | Saves your global preferences, custom theme palette, schedule, and per-site rules locally via `storage.local` and listens for live changes across tabs via `storage.onChanged`. |
| `tabs` | Reads the active tab's hostname to display the right per-site status and rule in the popup, updates toolbar icon/badge state on tab switches and navigation, broadcasts live theme changes to open tabs, and opens the Options page tab when requested. |
| `activeTab` | Grants temporary interaction with the currently active tab when you click the NoirFlow toolbar icon or press the toggle shortcut (`Alt+Shift+D`). |
| `scripting` | Declared in Manifest V3 alongside tab management for extension page-context compatibility; NoirFlow does not download or inject remote code. |
| `alarms` | Runs a lightweight local 1-minute alarm (`noirflow-schedule-tick`) solely when you enable **Scheduled** mode so tabs switch automatically between your configured start and end times. |
| `host_permissions` (`<all_urls>`) | Required so NoirFlow's dark-mode content scripts (`http://*/*`, `https://*/*`, and optionally `file://*/*`) can detect native dark themes and apply your chosen dark styles directly in your browser on the websites you visit, with zero data leaving your device. |

### Optional Local File Access (`file://*/*`)

NoirFlow includes `file://*/*` in its content script match patterns solely so users can optionally theme local HTML files (such as the bundled `tests/test-bench.html` verification page) if they explicitly enable local file access in their browser's extension settings.

### Children's Privacy & Changes to This Policy

Because NoirFlow collects no personal data from any user, it does not knowingly collect data from children. If a future version ever changes data handling or permissions, this `PRIVACY.md` file will be updated in the repository before release.

### Contact

Questions, bug reports, or privacy inquiries can be submitted via GitHub Issues:  
https://github.com/abdulrhmanpromax/NoirFlow/issues

---

## العربية (سياسة الخصوصية)

**تاريخ السريان:** 2026-12-26  
**الناشر:** abdulrhmanpromax  
**المستودع:** https://github.com/abdulrhmanpromax/NoirFlow  
**الدعم واستفسارات الخصوصية:** https://github.com/abdulrhmanpromax/NoirFlow/issues

### نظرة عامة

**NoirFlow** إضافة متصفح مجانية ومفتوحة المصدر (معيار Manifest V3) توفّر وضعاً داكناً تلقائياً وقابلاً للتخصيص، وتعمل **محلياً بنسبة 100% على جهازك**.

لا تقوم NoirFlow **بجمع أو إرسال أو بيع أو مشاركة** أي بيانات شخصية، أو سجل تصفح، أو محتوى صفحات، أو ضغطات مفاتيح، أو ملفات تعريف ارتباط، أو إحصائيات استخدام إلى أي خادم خارجي.

### البيانات المحفوظة محلياً على جهازك

تحفظ الإضافة الحد الأدنى من الإعدادات فقط محلياً لتذكّر تفضيلاتك:

1. **التخزين المحلي للإضافة (`storage.local`):** يحفظ تفضيلاتك العامة (وضع التشغيل، الثيم الافتراضي، المحرك، الجدولة، التباين، السطوع، تعتيم الصور، اللغة، كشف الوضع الداكن الأصلي، وإنقاذ الشعارات الداكنة)، وألوان الثيم المخصص، وقواعد كل موقع (مرتبطة باسم النطاق مثل `example.com`).
2. **ذاكرة مؤقتة محلية لمنع الوميض الأبيض (`window.localStorage` بالمفتاح `__noirflow_shield_cache_v1__`):** تحفظ فقط حالة التفعيل، ولون الخلفية والنص، وحالة الوضع الداكن الأصلي لتطبيق الحماية قبل أول رسم للصفحة، دون أي بيانات شخصية.

يمكنك تصدير أو استيراد أو حذف جميع الإعدادات في أي وقت من داخل **إعدادات NoirFlow ← الاستيراد والتصدير**، كما تُزال جميع البيانات عند حذف الإضافة.

### الشبكة والكود البعيد والأطراف الثالثة

- **صفر طلبات شبكة خارجية:** لا تحتوي الإضافة على أي أدوات تحليل (Analytics)، أو تتبّع (Telemetry)، أو إعلانات، أو شبكات توصيل محتوى (CDN) خارجية.
- الاستدعاء الوحيد للدالة `fetch()` في الكود يقرأ ملفات الترجمة المدمجة محلياً فقط (`locales/en.json` و`locales/ar.json`) عبر `runtime.getURL(...)`.
- **صفر كود بعيد:** جميع ملفات JavaScript وCSS وHTML والصور والترجمات مدمجة داخل حزمة الإضافة وتعمل تحت سياسة أمان صارمة (`script-src 'self'; object-src 'self';`).

### شرح الصلاحيات المطلوبة

| الصلاحية | سبب الاستخدام |
| --- | --- |
| `storage` | حفظ الإعدادات العامة، الثيم المخصص، الجدولة، وقواعد المواقع محلياً عبر `storage.local` ومزامنة التحديثات الحية بين التبويبات. |
| `tabs` | قراءة نطاق التبويب النشط لعرض قواعده، وتحديث أيقونة وشعار شريط الأدوات، وتطبيق التغييرات فوراً على التبويبات المفتوحة، وفتح صفحة الإعدادات. |
| `activeTab` | التفاعل المؤقت مع التبويب النشط عند النقر على أيقونة الإضافة أو الضغط على اختصار التبديل (`Alt+Shift+D`). |
| `scripting` | مُعلنة ضمن معيار Manifest V3 لدعم التوافق مع إدارة الصفحات؛ لا تقوم الإضافة بتحميل أو حقن أي كود بعيد. |
| `alarms` | تشغيل منبّه محلي خفيف كل دقيقة (`noirflow-schedule-tick`) فقط عند تفعيل وضع **الجدولة** للتبديل التلقائي بين وقتَي البداية والنهاية. |
| `host_permissions` (`<all_urls>`) | لتمكين سكربتات المحتوى من كشف الوضع الداكن الأصلي وتطبيق الثيم الداكن محلياً داخل المتصفح على المواقع التي تزورها دون خروج أي بيانات من جهازك. |

### التواصل

لأي استفسارات أو بلاغات تتعلق بالخصوصية، يرجى فتح تذكرة عبر GitHub Issues:  
https://github.com/abdulrhmanpromax/NoirFlow/issues
