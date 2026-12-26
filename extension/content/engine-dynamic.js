/**
 * NoirFlow — Primary Smart Dynamic Theme Engine
 * Semantic stylesheet parser + :root custom-property rewriter + 4-tier surface elevation
 * + WCAG AA text contrast guarantee + brand hue preservation + media protection
 * + dark logo / monochrome icon rescue + instant leak-free teardown.
 */
(function (root) {
  'use strict';

  if (root.NoirFlowDynamicEngine) return;

  const Color = root.NoirFlowColor;

  const BASE_STYLE_ID = 'noirflow-dynamic-base';
  const SHEETS_STYLE_ID = 'noirflow-dynamic-sheets';
  const SHADOW_STYLE_ID = 'noirflow-dynamic-shadow';

  const SKIP_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'LINK',
    'META',
    'TITLE',
    'HEAD',
    'NOSCRIPT',
    'BR',
    'WBR',
    'SOURCE',
    'TRACK',
    'PARAM',
    'BASE',
    'AREA',
    'MAP'
  ]);

  const MEDIA_TAGS = new Set(['IMG', 'VIDEO', 'PICTURE', 'CANVAS', 'IFRAME', 'EMBED', 'OBJECT', 'AUDIO']);
  const FORM_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'OPTGROUP']);
  const INTERACTIVE_TAGS = new Set(['A', 'BUTTON', 'SUMMARY']);

  let active = false;
  let currentConfig = null;
  let themeRgb = null;
  let processedNodes = new WeakSet();
  let originalStyles = new WeakMap(); // Element -> Map<prop, { value, priority }>
  let logoCache = new WeakMap(); // HTMLImageElement -> 'invert' | 'backdrop' | 'none'
  let trackedShadowRoots = []; // WeakRef<ShadowRoot>[] or ShadowRoot[]
  let currentCssVarsOverride = '';

  function adjustThemePalette(theme, contrastPct, brightnessPct) {
    const base = Color.themeToRgb(theme);
    const cFactor = Math.max(0.8, Math.min(1.3, (contrastPct || 100) / 100));
    const bFactor = Math.max(0.8, Math.min(1.2, (brightnessPct || 100) / 100));

    const tweak = (col, isBg) => {
      const hsl = Color.rgbToHsl(col.r, col.g, col.b);
      let l = hsl.l;
      if (isBg) {
        // Brightness scales dark surfaces mildly; higher contrast deepens bg slightly
        l = l * bFactor * (1 - (cFactor - 1) * 0.28);
      } else {
        // Text / accents scale contrast upward cleanly
        l = 0.5 + (l - 0.5) * cFactor;
        l = l * Math.max(0.88, bFactor);
      }
      const rgb = Color.hslToRgb(hsl.h, hsl.s, Math.max(0, Math.min(1, l)));
      return { r: rgb.r, g: rgb.g, b: rgb.b, a: 1 };
    };

    const bg = tweak(base.bg, true);
    const surface = tweak(base.surface, true);
    const surfaceElevated = tweak(base.surfaceElevated, true);
    const text = Color.ensureContrast(tweak(base.text, false), bg, 4.5, '#F2F2F7');
    const textMuted = Color.ensureContrast(tweak(base.textMuted, false), surface, 4.5, '#C4C4CE');
    const border = tweak(base.border, false);
    const accent = Color.ensureContrast(tweak(base.accent, false), bg, 4.5, '#8AB4F8');

    return {
      bg,
      surface,
      surfaceElevated,
      text,
      textMuted,
      border,
      accent,
      hex: {
        bg: Color.toHex(bg),
        surface: Color.toHex(surface),
        surfaceElevated: Color.toHex(surfaceElevated),
        text: Color.toHex(text),
        textMuted: Color.toHex(textMuted),
        border: Color.toHex(border),
        accent: Color.toHex(accent)
      }
    };
  }

  function buildBaseCss(config, palette) {
    const dim = Math.max(0.5, Math.min(1, (config.imageDimming !== undefined ? config.imageDimming : 92) / 100));
    const brightHover = Boolean(config.brightenOnHover);
    const h = palette.hex;

    const selectionBg = Color.toCssColor({ ...palette.accent, a: 0.34 });
    const shadowDark = '0 6px 24px rgba(0, 0, 0, 0.48), 0 0 0 1px rgba(255, 255, 255, 0.05)';
    const scrollbarThumb = Color.toHex(Color.mixRgb(palette.border, palette.textMuted, 0.38));

    return `
/* NoirFlow Smart Dynamic Engine — Base Layer */
:root,
html[data-noirflow-engine="dynamic"] {
  color-scheme: dark !important;
  --nf-bg: ${h.bg};
  --nf-surface: ${h.surface};
  --nf-surface-elevated: ${h.surfaceElevated};
  --nf-text: ${h.text};
  --nf-text-muted: ${h.textMuted};
  --nf-border: ${h.border};
  --nf-accent: ${h.accent};
  accent-color: ${h.accent};
  scrollbar-color: ${scrollbarThumb} ${h.bg};
}

/* Legacy WebKit scrollbar fallback — no transition on scrollbar-color (WebKit bug 311752) */
@supports not (scrollbar-color: auto) {
  html[data-noirflow-engine="dynamic"]::-webkit-scrollbar {
    width: 11px;
    height: 11px;
  }
  html[data-noirflow-engine="dynamic"]::-webkit-scrollbar-track {
    background: ${h.bg};
  }
  html[data-noirflow-engine="dynamic"]::-webkit-scrollbar-thumb {
    background-color: ${scrollbarThumb};
    border-radius: 6px;
    border: 2px solid ${h.bg};
  }
}

html[data-noirflow-engine="dynamic"],
html[data-noirflow-engine="dynamic"] body {
  background-color: ${h.bg} !important;
  color: ${h.text} !important;
}

html[data-noirflow-engine="dynamic"] ::selection {
  background-color: ${selectionBg} !important;
  color: ${h.text} !important;
}

html[data-noirflow-engine="dynamic"] a {
  color: ${h.accent};
}

html[data-noirflow-engine="dynamic"] a:focus-visible,
html[data-noirflow-engine="dynamic"] button:focus-visible,
html[data-noirflow-engine="dynamic"] input:focus-visible,
html[data-noirflow-engine="dynamic"] select:focus-visible,
html[data-noirflow-engine="dynamic"] textarea:focus-visible {
  outline: 2px solid ${h.accent} !important;
  outline-offset: 2px !important;
}

/* Native form & control polish */
html[data-noirflow-engine="dynamic"] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="image"]),
html[data-noirflow-engine="dynamic"] textarea,
html[data-noirflow-engine="dynamic"] select {
  background-color: ${h.surface} !important;
  color: ${h.text} !important;
  border-color: ${h.border} !important;
  color-scheme: dark !important;
}

html[data-noirflow-engine="dynamic"] input::placeholder,
html[data-noirflow-engine="dynamic"] textarea::placeholder {
  color: ${h.textMuted} !important;
  opacity: 0.9 !important;
}

html[data-noirflow-engine="dynamic"] input::file-selector-button {
  background-color: ${h.surfaceElevated} !important;
  color: ${h.text} !important;
  border: 1px solid ${h.border} !important;
}

html[data-noirflow-engine="dynamic"] button,
html[data-noirflow-engine="dynamic"] [role="button"] {
  color-scheme: dark;
}

html[data-noirflow-engine="dynamic"] table,
html[data-noirflow-engine="dynamic"] th,
html[data-noirflow-engine="dynamic"] td,
html[data-noirflow-engine="dynamic"] hr,
html[data-noirflow-engine="dynamic"] fieldset {
  border-color: ${h.border};
}

html[data-noirflow-engine="dynamic"] th {
  background-color: ${h.surfaceElevated};
  color: ${h.text};
}

html[data-noirflow-engine="dynamic"] pre,
html[data-noirflow-engine="dynamic"] code,
html[data-noirflow-engine="dynamic"] kbd {
  color-scheme: dark;
}

html[data-noirflow-engine="dynamic"] dialog,
html[data-noirflow-engine="dynamic"] [role="dialog"] {
  background-color: ${h.surfaceElevated};
  color: ${h.text};
  border-color: ${h.border};
  box-shadow: ${shadowDark};
}

/* Zero media corruption & configurable image dimming */
html[data-noirflow-engine="dynamic"] img:not([data-noirflow-logo]),
html[data-noirflow-engine="dynamic"] video,
html[data-noirflow-engine="dynamic"] picture img:not([data-noirflow-logo]),
html[data-noirflow-engine="dynamic"] canvas {
  filter: ${dim < 0.995 ? `brightness(${dim.toFixed(2)})` : 'none'};
  transition: filter 160ms ease;
}

${
  brightHover && dim < 0.995
    ? `
html[data-noirflow-engine="dynamic"] img:not([data-noirflow-logo]):hover,
html[data-noirflow-engine="dynamic"] video:hover,
html[data-noirflow-engine="dynamic"] picture img:not([data-noirflow-logo]):hover {
  filter: brightness(1);
}
`
    : ''
}

/* Dark logo / monochrome icon rescue */
html[data-noirflow-engine="dynamic"] [data-noirflow-logo="invert"] {
  filter: invert(0.92) hue-rotate(180deg) brightness(1.08) !important;
}

html[data-noirflow-engine="dynamic"] [data-noirflow-logo="backdrop"] {
  background-color: rgba(242, 242, 247, 0.90) !important;
  border-radius: 6px !important;
  padding: 2px 5px !important;
  box-sizing: content-box !important;
}
`;
  }

  function buildShadowBaseCss(config, palette) {
    const dim = Math.max(0.5, Math.min(1, (config.imageDimming !== undefined ? config.imageDimming : 92) / 100));
    const h = palette.hex;
    return `
:host {
  color-scheme: dark;
  --nf-bg: ${h.bg};
  --nf-surface: ${h.surface};
  --nf-surface-elevated: ${h.surfaceElevated};
  --nf-text: ${h.text};
  --nf-text-muted: ${h.textMuted};
  --nf-border: ${h.border};
  --nf-accent: ${h.accent};
}
a { color: ${h.accent}; }
input, textarea, select {
  background-color: ${h.surface};
  color: ${h.text};
  border-color: ${h.border};
  color-scheme: dark;
}
img:not([data-noirflow-logo]), video {
  filter: ${dim < 0.995 ? `brightness(${dim.toFixed(2)})` : 'none'};
}
[data-noirflow-logo="invert"] {
  filter: invert(0.92) hue-rotate(180deg) brightness(1.08) !important;
}
[data-noirflow-logo="backdrop"] {
  background-color: rgba(242, 242, 247, 0.90) !important;
  border-radius: 6px !important;
  padding: 2px 5px !important;
}
`;
  }

  /**
   * Safely parses accessible CSSStyleSheets to transform light :root custom properties
   * into dark equivalents without breaking CSS variables used by site components.
   */
  function collectCustomPropertyOverrides(palette) {
    const overrides = [];
    const seen = new Set();
    const sheets = document.styleSheets;

    const processStyleDecl = (styleDecl) => {
      if (!styleDecl) return;
      for (let k = 0; k < styleDecl.length; k++) {
        const prop = styleDecl[k];
        if (!prop || !prop.startsWith('--') || prop.startsWith('--nf-')) continue;
        if (seen.has(prop)) continue;
        const val = (styleDecl.getPropertyValue(prop) || '').trim();
        if (!val || val.includes('var(')) continue;
        const parsed = Color.parseColor(val);
        if (!parsed || parsed.a < 0.25) continue;

        const lower = prop.toLowerCase();
        const isTextVar = /\b(text|fg|foreground|ink|font|heading|label|body-color|title|copy|muted|caption)\b/.test(lower);
        const isBorderVar = /\b(border|divider|line|outline|stroke|sep|rule|hairline)\b/.test(lower);
        const isBgVar = /\b(bg|background|surface|canvas|card|panel|sheet|paper|page|elevated|header|nav|modal|dialog|footer|sidebar)\b/.test(lower);
        const isAccentVar = /\b(accent|primary|brand|link|highlight)\b/.test(lower);

        let mapped = null;
        if (isBorderVar) {
          mapped = Color.mapBorderColor(parsed, palette);
        } else if (isAccentVar) {
          mapped = Color.mapTextColor(parsed, palette.bg, palette, { isLink: true, minRatio: 4.5 });
        } else if (isTextVar) {
          mapped = Color.mapTextColor(parsed, palette.surface, palette, { minRatio: 4.5 });
        } else if (isBgVar) {
          const hint = /\b(header|nav|modal|dialog|elevated|popover)\b/.test(lower)
            ? 3
            : /\b(card|panel|surface|sheet)\b/.test(lower)
              ? 2
              : /\b(page|canvas|body|app|bg)\b/.test(lower)
                ? 0
                : 1;
          mapped = Color.mapSurfaceColor(parsed, palette, hint);
        }

        if (mapped) {
          seen.add(prop);
          overrides.push(`  ${prop}: ${Color.toCssColor(mapped)};`);
        }
      }
    };

    const walkRules = (rules) => {
      if (!rules) return;
      for (let i = 0; i < rules.length; i++) {
        let rule;
        try {
          rule = rules[i];
        } catch (_err) {
          continue;
        }
        if (!rule) continue;
        if (rule.type === 1 /* STYLE_RULE */ && rule.selectorText) {
          if (/(^|,)\s*(:root|html|\[data-theme|body)\b/i.test(rule.selectorText)) {
            if (!/dark/i.test(rule.selectorText)) {
              processStyleDecl(rule.style);
            }
          }
        } else if (rule.type === 4 /* MEDIA_RULE */ && rule.conditionText) {
          if (!/prefers-color-scheme\s*:\s*dark/i.test(rule.conditionText) && !/print/i.test(rule.conditionText)) {
            try {
              if (!window.matchMedia || window.matchMedia(rule.conditionText).matches) {
                walkRules(rule.cssRules);
              }
            } catch (_err) {
              // Unsupported media rule
            }
          }
        }
      }
    };

    for (let i = 0; i < sheets.length; i++) {
      const sheet = sheets[i];
      if (sheet.ownerNode && sheet.ownerNode.hasAttribute && sheet.ownerNode.hasAttribute('data-noirflow')) {
        continue;
      }
      let rules;
      try {
        rules = sheet.cssRules;
      } catch (_secErr) {
        // Cross-origin stylesheet — safely skipped
        continue;
      }
      walkRules(rules);
    }

    if (overrides.length === 0) return '';
    return `/* NoirFlow :root custom property overrides */\n:root {\n${overrides.join('\n')}\n}\n`;
  }

  function rememberAndSetStyle(el, prop, value, priority) {
    if (!el || !el.style) return;
    let map = originalStyles.get(el);
    if (!map) {
      map = new Map();
      originalStyles.set(el, map);
      el.setAttribute('data-noirflow-styled', '1');
    }
    if (!map.has(prop)) {
      map.set(prop, {
        value: el.style.getPropertyValue(prop),
        priority: el.style.getPropertyPriority(prop)
      });
    }
    el.style.setProperty(prop, value, priority || 'important');
  }

  function getElevationHint(el, cs) {
    const tag = el.tagName;
    if (tag === 'HTML' || tag === 'BODY') return 0;
    const role = (el.getAttribute('role') || '').toLowerCase();
    const pos = cs.position;
    if (
      tag === 'HEADER' ||
      tag === 'NAV' ||
      tag === 'DIALOG' ||
      role === 'banner' ||
      role === 'navigation' ||
      role === 'dialog' ||
      role === 'menu' ||
      role === 'listbox' ||
      pos === 'fixed' ||
      pos === 'sticky'
    ) {
      return 3;
    }

    const cls = typeof el.className === 'string' ? el.className.toLowerCase() : '';
    if (/\b(modal|popover|dropdown|tooltip|navbar|topbar|header|toast|sheet)\b/.test(cls)) {
      return 3;
    }
    if (
      FORM_TAGS.has(tag) ||
      tag === 'ARTICLE' ||
      tag === 'ASIDE' ||
      tag === 'BLOCKQUOTE' ||
      tag === 'PRE' ||
      tag === 'TABLE' ||
      tag === 'BUTTON' ||
      role === 'button' ||
      /\b(card|panel|box|tile|widget|callout|alert|badge|pill|chip|sidebar|item)\b/.test(cls)
    ) {
      return 2;
    }
    if (cs.boxShadow && cs.boxShadow !== 'none') {
      return 2;
    }
    return 1;
  }

  function findEffectiveDarkBg(el) {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const cs = window.getComputedStyle(cur);
      const bg = Color.parseColor(cs.backgroundColor);
      if (bg && bg.a >= 0.45) {
        return bg;
      }
      if (cur.parentElement) {
        cur = cur.parentElement;
      } else {
        const rootNode = cur.getRootNode && cur.getRootNode();
        cur = rootNode && rootNode.host ? rootNode.host : null;
      }
    }
    return themeRgb.bg;
  }

  function hasPhotographicBg(bgImage) {
    if (!bgImage || bgImage === 'none') return false;
    return /url\s*\(/i.test(bgImage);
  }

  function transformLightGradient(bgImage, palette) {
    if (!bgImage || bgImage === 'none' || hasPhotographicBg(bgImage)) return null;
    if (!/gradient\s*\(/i.test(bgImage)) return null;

    // Replace light color stops inside gradients with dark surface equivalents
    const colorTokenRegex = /(rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-fA-F]{3,8})/gi;
    let changed = false;
    const replaced = bgImage.replace(colorTokenRegex, (token) => {
      const parsed = Color.parseColor(token);
      if (!parsed || parsed.a < 0.08) return token;
      const lum = Color.relativeLuminance(parsed);
      if (lum > 0.35) {
        const mapped = Color.mapSurfaceColor(parsed, palette, 1);
        if (mapped) {
          changed = true;
          return Color.toCssColor(mapped);
        }
      }
      return token;
    });
    return changed ? replaced : null;
  }

  function transformBoxShadow(boxShadow) {
    if (!boxShadow || boxShadow === 'none') return null;
    // Detect soft black/gray shadows typical of light mode and deepen them for dark surfaces
    if (/rgba?\(\s*(?:0|[1-6]\d)\s*,\s*(?:0|[1-6]\d)\s*,\s*(?:0|[1-6]\d)/i.test(boxShadow)) {
      return '0 6px 22px rgba(0, 0, 0, 0.48), 0 0 0 1px rgba(255, 255, 255, 0.06)';
    }
    return null;
  }

  /**
   * Smart Dark Logo / Monochrome Icon Rescue for inline <svg>.
   */
  function inspectSvgLogo(svgEl) {
    if (!svgEl || !currentConfig || !currentConfig.rescueLogos) return;
    if (svgEl.hasAttribute('data-noirflow-logo')) return;

    const rect = svgEl.getBoundingClientRect();
    const w = rect.width || parseFloat(svgEl.getAttribute('width') || '0');
    const h = rect.height || parseFloat(svgEl.getAttribute('height') || '0');
    // Skip huge decorative illustrations/charts
    if (w > 320 || h > 130 || (w === 0 && h === 0)) return;

    const inChrome = Boolean(svgEl.closest('header, nav, [role="banner"], [role="navigation"], a, button, .logo, .brand'));
    const cls = typeof svgEl.className === 'object' ? (svgEl.className.baseVal || '') : String(svgEl.className || '');
    const hint = /\b(logo|brand|mark|wordmark|icon)\b/i.test(`${cls} ${svgEl.getAttribute('aria-label') || ''}`);
    if (!inChrome && !hint) return;

    const shapes = svgEl.querySelectorAll('path, circle, rect, polygon, ellipse, polyline, line, text');
    if (shapes.length === 0) return;

    let darkCount = 0;
    let lightOrColorCount = 0;

    for (let i = 0; i < Math.min(shapes.length, 40); i++) {
      const sh = shapes[i];
      const cs = window.getComputedStyle(sh);
      const candidates = [cs.fill, cs.stroke];
      for (const raw of candidates) {
        if (!raw || raw === 'none' || raw.startsWith('url(')) continue;
        const c = Color.parseColor(raw);
        if (!c || c.a < 0.2) continue;
        const lum = Color.relativeLuminance(c);
        const hsl = Color.rgbToHsl(c.r, c.g, c.b);
        if (lum < 0.16 && hsl.s < 0.28) {
          darkCount++;
        } else if (lum >= 0.45 || hsl.s >= 0.35) {
          lightOrColorCount++;
        }
      }
    }

    if (darkCount > 0 && lightOrColorCount === 0) {
      svgEl.setAttribute('data-noirflow-logo', 'invert');
    }
  }

  /**
   * Smart Dark Logo Rescue for small transparent PNG/SVG <img> tags.
   * Uses CORS-safe offscreen canvas sampling (wrapped in try/catch).
   */
  function inspectImageLogo(imgEl) {
    if (!imgEl || !currentConfig || !currentConfig.rescueLogos) return;
    if (imgEl.hasAttribute('data-noirflow-logo')) return;
    if (logoCache.has(imgEl)) {
      const cached = logoCache.get(imgEl);
      if (cached !== 'none') imgEl.setAttribute('data-noirflow-logo', cached);
      return;
    }

    const src = (imgEl.currentSrc || imgEl.getAttribute('src') || '').toLowerCase();
    if (!src) return;

    const inChrome = Boolean(imgEl.closest('header, nav, [role="banner"], [role="navigation"], .logo, .brand'));
    const alt = (imgEl.getAttribute('alt') || '').toLowerCase();
    const cls = typeof imgEl.className === 'string' ? imgEl.className.toLowerCase() : '';
    const isLogoHint =
      inChrome || /\b(logo|brand|wordmark|mark|monogram)\b/.test(`${alt} ${cls} ${src}`);
    if (!isLogoHint) return;

    const rect = imgEl.getBoundingClientRect();
    const w = rect.width || imgEl.naturalWidth || 0;
    const h = rect.height || imgEl.naturalHeight || 0;
    if (w === 0 || h === 0 || w > 300 || h > 110) return;

    // Direct inspection for SVG data URIs (works without canvas)
    if (src.startsWith('data:image/svg+xml')) {
      const rawUri = imgEl.getAttribute('src') || '';
      const decoded = (() => {
        try {
          if (rawUri.includes(';base64,')) return atob(rawUri.split(';base64,')[1]);
          return decodeURIComponent(rawUri.split(',')[1] || '');
        } catch (_err) {
          return '';
        }
      })();
      if (decoded) {
        const hasDark = /fill\s*[:=]\s*['"]?\s*(#000|#111|#1a1a1a|#222|#0f172a|black|rgb\(\s*0)/i.test(decoded);
        const hasLight = /fill\s*[:=]\s*['"]?\s*(#fff|#fef|#f8f|white)/i.test(decoded);
        if (hasDark && !hasLight) {
          imgEl.setAttribute('data-noirflow-logo', 'invert');
          logoCache.set(imgEl, 'invert');
          return;
        }
      }
    }

    if (!imgEl.complete || imgEl.naturalWidth === 0) {
      imgEl.addEventListener('load', () => inspectImageLogo(imgEl), { once: true });
      return;
    }

    // Offscreen canvas pixel luminance check for transparent dark logos (CORS-safe)
    try {
      const sw = 32;
      const sh = 32;
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(imgEl, 0, 0, sw, sh);
      const data = ctx.getImageData(0, 0, sw, sh).data;

      let transparentPixels = 0;
      let opaquePixels = 0;
      let lumSum = 0;
      let satSum = 0;
      const total = sw * sh;

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 40) {
          transparentPixels++;
          continue;
        }
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        opaquePixels++;
        lumSum += Color.relativeLuminance({ r, g, b });
        satSum += Color.rgbToHsl(r, g, b).s;
      }

      if (opaquePixels < 8) return;
      const transparentRatio = transparentPixels / total;
      const avgLum = lumSum / opaquePixels;
      const avgSat = satSum / opaquePixels;

      let decision = 'none';
      if (transparentRatio >= 0.15 && avgLum < 0.18 && avgSat < 0.22) {
        decision = 'invert';
      } else if (transparentRatio >= 0.15 && avgLum < 0.12 && avgSat >= 0.22) {
        decision = 'backdrop';
      }

      logoCache.set(imgEl, decision);
      if (decision !== 'none') {
        imgEl.setAttribute('data-noirflow-logo', decision);
      }
    } catch (_corsErr) {
      // Cross-origin tainted canvas: safely skip without console error
      logoCache.set(imgEl, 'none');
    }
  }

  function processElement(el) {
    if (!active || !el || el.nodeType !== 1) return;
    if (SKIP_TAGS.has(el.tagName)) return;
    if (processedNodes.has(el)) return;
    processedNodes.add(el);

    if (el.tagName === 'SVG' || el.tagName === 'svg') {
      inspectSvgLogo(el);
      return;
    }

    // Never mutate child geometry nodes inside SVG namespaces (prevents chart/icon corruption & speeds up traversal)
    if (el.namespaceURI === 'http://www.w3.org/2000/svg') {
      return;
    }

    if (el.tagName === 'IMG') {
      inspectImageLogo(el);
      return;
    }

    if (MEDIA_TAGS.has(el.tagName)) {
      return;
    }

    let cs;
    try {
      cs = window.getComputedStyle(el);
    } catch (_err) {
      return;
    }
    if (!cs) return;

    const tag = el.tagName;
    const isLink = tag === 'A' || Boolean(el.closest && el.closest('a'));
    const hasBgPhoto = hasPhotographicBg(cs.backgroundImage);
    const levelHint = getElevationHint(el, cs);

    // 1. Background surface mapping (never overwrite photographic CSS background-image)
    let resolvedBgForText = null;
    if (!hasBgPhoto) {
      const parsedBg = Color.parseColor(cs.backgroundColor);
      if (parsedBg && parsedBg.a > 0.04) {
        const mappedBg = Color.mapSurfaceColor(parsedBg, themeRgb, levelHint);
        if (mappedBg) {
          rememberAndSetStyle(el, 'background-color', Color.toCssColor(mappedBg), 'important');
          resolvedBgForText = mappedBg;
        } else {
          resolvedBgForText = parsedBg;
        }
      }

      // Light CSS gradients
      const darkGradient = transformLightGradient(cs.backgroundImage, themeRgb);
      if (darkGradient) {
        rememberAndSetStyle(el, 'background-image', darkGradient, 'important');
      }
    }

    if (!resolvedBgForText) {
      resolvedBgForText = hasBgPhoto ? { r: 22, g: 22, b: 26, a: 1 } : findEffectiveDarkBg(el);
    }

    // 2. Text color mapping with WCAG AA contrast guarantee (skipped on hero bg-image containers whose text is already light)
    const parsedFg = Color.parseColor(cs.color);
    if (parsedFg && (!hasBgPhoto || Color.relativeLuminance(parsedFg) < 0.45)) {
      const fontSize = parseFloat(cs.fontSize) || 16;
      const fontWeight = parseInt(cs.fontWeight, 10) || 400;
      const isLargeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const minRatio = isLargeText ? 3.0 : 4.5;

      const mappedFg = Color.mapTextColor(parsedFg, resolvedBgForText, themeRgb, {
        minRatio,
        isLink: isLink && !INTERACTIVE_TAGS.has(tag) ? true : tag === 'A'
      });
      if (mappedFg) {
        rememberAndSetStyle(el, 'color', Color.toCssColor(mappedFg), 'important');
      }
    }

    // 3. Borders (only touch visible borders with non-zero width)
    const borderProps = [
      ['border-top-width', 'border-top-color'],
      ['border-right-width', 'border-right-color'],
      ['border-bottom-width', 'border-bottom-color'],
      ['border-left-width', 'border-left-color']
    ];
    for (const [wProp, cProp] of borderProps) {
      const wVal = parseFloat(cs.getPropertyValue(wProp));
      if (wVal > 0) {
        const bColor = Color.parseColor(cs.getPropertyValue(cProp));
        if (bColor) {
          const mappedBorder = Color.mapBorderColor(bColor, themeRgb);
          if (mappedBorder) {
            rememberAndSetStyle(el, cProp, Color.toCssColor(mappedBorder), 'important');
          }
        }
      }
    }

    // 4. Subtle dark elevation shadows
    if (cs.boxShadow && cs.boxShadow !== 'none' && levelHint >= 2) {
      const mappedShadow = transformBoxShadow(cs.boxShadow);
      if (mappedShadow) {
        rememberAndSetStyle(el, 'box-shadow', mappedShadow, 'important');
      }
    }

    // 5. Text-shadow cleanup (light-theme white halos look ghostly on dark surfaces)
    if (cs.textShadow && cs.textShadow !== 'none') {
      if (/rgba?\(\s*2[3-5]\d|white|#fff/i.test(cs.textShadow)) {
        rememberAndSetStyle(el, 'text-shadow', 'none', 'important');
      }
    }
  }

  function processSubtree(rootNode) {
    if (!active || !rootNode) return;
    if (rootNode.nodeType === 1) {
      processElement(rootNode);
      if (rootNode.shadowRoot && rootNode.shadowRoot.mode === 'open') {
        registerShadowRoot(rootNode.shadowRoot);
        processSubtree(rootNode.shadowRoot);
      }
    }

    let walker;
    try {
      walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_ELEMENT);
    } catch (_err) {
      return;
    }

    let node;
    while ((node = walker.nextNode())) {
      processElement(node);
      if (node.shadowRoot && node.shadowRoot.mode === 'open') {
        registerShadowRoot(node.shadowRoot);
        processSubtree(node.shadowRoot);
      }
    }
  }

  function getLiveShadowRoots() {
    const alive = [];
    const nextTracked = [];
    for (const ref of trackedShadowRoots) {
      const sr = typeof WeakRef !== 'undefined' && ref instanceof WeakRef ? ref.deref() : ref;
      if (sr && sr.host && sr.host.isConnected) {
        alive.push(sr);
        nextTracked.push(ref);
      }
    }
    trackedShadowRoots = nextTracked;
    return alive;
  }

  function injectShadowStyle(sr) {
    if (!active || !sr || !currentConfig || !themeRgb) return;
    let ss = sr.querySelector(`style#${SHADOW_STYLE_ID}`);
    if (!ss) {
      ss = document.createElement('style');
      ss.id = SHADOW_STYLE_ID;
      ss.setAttribute('data-noirflow', 'dynamic-shadow');
      sr.appendChild(ss);
    }
    ss.textContent = buildShadowBaseCss(currentConfig, themeRgb);
  }

  function registerShadowRoot(sr) {
    if (!sr || sr.mode !== 'open') return;
    const existing = getLiveShadowRoots();
    if (!existing.includes(sr)) {
      trackedShadowRoots.push(typeof WeakRef !== 'undefined' ? new WeakRef(sr) : sr);
    }
    if (active) {
      injectShadowStyle(sr);
    }
  }

  function clearInlineStylesInRoot(rootNode) {
    if (!rootNode || !rootNode.querySelectorAll) return;
    const styled = rootNode.querySelectorAll('[data-noirflow-styled]');
    styled.forEach((el) => {
      const map = originalStyles.get(el);
      if (map) {
        for (const [prop, prev] of map.entries()) {
          if (prev.value) {
            el.style.setProperty(prop, prev.value, prev.priority || '');
          } else {
            el.style.removeProperty(prop);
          }
        }
        originalStyles.delete(el);
      }
      el.removeAttribute('data-noirflow-styled');
    });

    rootNode.querySelectorAll('[data-noirflow-logo]').forEach((el) => {
      el.removeAttribute('data-noirflow-logo');
    });
  }

  function apply(config, shadowRoots) {
    const html = document.documentElement;
    if (!html) return;

    const palette = adjustThemePalette(config.theme, config.contrast, config.brightness);
    currentConfig = config;
    themeRgb = palette;

    // Fresh theme pass: clear previous inline overrides cleanly so switching themes is instant & exact
    if (active) {
      clearInlineStylesInRoot(document);
      for (const sr of getLiveShadowRoots()) {
        clearInlineStylesInRoot(sr);
      }
      processedNodes = new WeakSet();
    }

    active = true;
    html.setAttribute('data-noirflow-engine', 'dynamic');
    html.setAttribute('data-noirflow-theme', config.themeId || 'charcoal');

    // 1. Base stylesheet
    let baseStyle = document.getElementById(BASE_STYLE_ID);
    if (!baseStyle) {
      baseStyle = document.createElement('style');
      baseStyle.id = BASE_STYLE_ID;
      baseStyle.setAttribute('data-noirflow', 'dynamic-base');
      (document.head || html).appendChild(baseStyle);
    }
    baseStyle.textContent = buildBaseCss(config, palette);

    // 2. Stylesheet :root custom property overrides (CORS-safe)
    currentCssVarsOverride = collectCustomPropertyOverrides(palette);
    let sheetsStyle = document.getElementById(SHEETS_STYLE_ID);
    if (!sheetsStyle) {
      sheetsStyle = document.createElement('style');
      sheetsStyle.id = SHEETS_STYLE_ID;
      sheetsStyle.setAttribute('data-noirflow', 'dynamic-sheets');
      (document.head || html).appendChild(sheetsStyle);
    }
    sheetsStyle.textContent = currentCssVarsOverride;

    // 3. Register any open Shadow DOM roots discovered externally
    if (Array.isArray(shadowRoots)) {
      for (const sr of shadowRoots) {
        registerShadowRoot(sr);
      }
    }
    for (const sr of getLiveShadowRoots()) {
      injectShadowStyle(sr);
    }

    // 4. Semantic DOM pass
    if (document.body) {
      processSubtree(document.body);
    } else {
      processElement(html);
    }
  }

  function processBatch(nodes) {
    if (!active || !nodes || nodes.length === 0) return;
    for (const node of nodes) {
      if (node && node.isConnected) {
        processSubtree(node);
      }
    }
  }

  function reprocessLogos() {
    if (!active || !currentConfig || !currentConfig.rescueLogos) return;
    const imgs = document.querySelectorAll('img:not([data-noirflow-logo])');
    imgs.forEach((img) => inspectImageLogo(img));
    const svgs = document.querySelectorAll('svg:not([data-noirflow-logo])');
    svgs.forEach((svg) => inspectSvgLogo(svg));
  }

  function teardown() {
    active = false;

    const baseStyle = document.getElementById(BASE_STYLE_ID);
    if (baseStyle && baseStyle.parentNode) baseStyle.parentNode.removeChild(baseStyle);

    const sheetsStyle = document.getElementById(SHEETS_STYLE_ID);
    if (sheetsStyle && sheetsStyle.parentNode) sheetsStyle.parentNode.removeChild(sheetsStyle);

    clearInlineStylesInRoot(document);

    for (const sr of getLiveShadowRoots()) {
      try {
        clearInlineStylesInRoot(sr);
        const ss = sr.querySelector(`style#${SHADOW_STYLE_ID}`);
        if (ss && ss.parentNode) ss.parentNode.removeChild(ss);
      } catch (_err) {
        // Ignore detached shadow roots
      }
    }

    const html = document.documentElement;
    if (html && html.getAttribute('data-noirflow-engine') === 'dynamic') {
      html.removeAttribute('data-noirflow-engine');
      html.removeAttribute('data-noirflow-theme');
    }

    processedNodes = new WeakSet();
    originalStyles = new WeakMap();
    logoCache = new WeakMap();
    currentCssVarsOverride = '';
    currentConfig = null;
    themeRgb = null;
  }

  root.NoirFlowDynamicEngine = {
    apply,
    teardown,
    processBatch,
    registerShadowRoot,
    getLiveShadowRoots,
    reprocessLogos,
    isActive: () => active
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
