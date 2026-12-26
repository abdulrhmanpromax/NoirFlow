/**
 * NoirFlow — Smart Native Dark Mode Detector
 * Inspects:
 *   1. <meta name="color-scheme"> and computed CSS color-scheme declarations
 *   2. Active @media (prefers-color-scheme: dark) stylesheet rules (CORS-safe try/catch)
 *   3. Computed WCAG relative luminance of html, body, and primary layout containers
 */
(function (root) {
  'use strict';

  if (root.NoirFlowDetector) return;

  const Color = root.NoirFlowColor;

  function parseMetaColorScheme() {
    const metas = document.querySelectorAll('meta[name="color-scheme"]');
    for (const meta of metas) {
      const content = (meta.getAttribute('content') || '').toLowerCase();
      if (!content) continue;
      // Explicit "dark" only or "dark light" where dark is primary preference
      if (/\bonly\s+dark\b/.test(content) || content.trim() === 'dark') {
        return { declaresDark: true, darkOnly: true, raw: content };
      }
      if (content.includes('dark')) {
        return { declaresDark: true, darkOnly: false, raw: content };
      }
    }
    return { declaresDark: false, darkOnly: false, raw: '' };
  }

  function hasComputedDarkColorScheme() {
    const html = document.documentElement;
    const body = document.body;
    const check = (el) => {
      if (!el) return false;
      const cs = (window.getComputedStyle(el).colorScheme || '').toLowerCase();
      if (cs.includes('dark')) {
        const prefersDark =
          typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
        return cs.trim() === 'dark' || cs.includes('only dark') || prefersDark;
      }
      return false;
    };
    return check(html) || check(body);
  }

  function hasActiveDarkMediaRules() {
    const prefersDark =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (!prefersDark) return false;

    let darkRulesCount = 0;
    const sheets = document.styleSheets;
    for (let i = 0; i < sheets.length; i++) {
      const sheet = sheets[i];
      // Skip NoirFlow's own injected stylesheets
      if (sheet.ownerNode && sheet.ownerNode.hasAttribute && sheet.ownerNode.hasAttribute('data-noirflow')) {
        continue;
      }
      let rules;
      try {
        rules = sheet.cssRules;
      } catch (_secErr) {
        // Cross-origin stylesheet — safely ignore
        continue;
      }
      if (!rules) continue;
      for (let j = 0; j < rules.length; j++) {
        const rule = rules[j];
        if (rule.type === 4 /* CSSRule.MEDIA_RULE */ && rule.conditionText) {
          if (/prefers-color-scheme\s*:\s*dark/i.test(rule.conditionText)) {
            if (rule.cssRules && rule.cssRules.length > 0) {
              darkRulesCount += rule.cssRules.length;
              if (darkRulesCount >= 2) return true;
            }
          }
        }
      }
    }
    return false;
  }

  function getEffectiveBackground(el) {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const raw = window.getComputedStyle(cur).backgroundColor;
      const parsed = Color.parseColor(raw);
      if (parsed && parsed.a > 0.25) {
        return parsed;
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function sampleContainerLuminance() {
    const candidates = [];
    if (document.body) candidates.push(document.body);
    if (document.documentElement) candidates.push(document.documentElement);
    const mains = document.querySelectorAll('main, [role="main"], #app, #root, .app, article');
    for (let i = 0; i < Math.min(mains.length, 4); i++) {
      candidates.push(mains[i]);
    }

    let darkCount = 0;
    let lightCount = 0;
    let minLum = 1;
    let avgLumSum = 0;
    let samples = 0;

    for (const el of candidates) {
      const bg = getEffectiveBackground(el);
      if (!bg) continue;
      const lum = Color.relativeLuminance(bg);
      samples++;
      avgLumSum += lum;
      if (lum < minLum) minLum = lum;
      if (lum < 0.22) darkCount++;
      else if (lum > 0.55) lightCount++;
    }

    // Check root text color too: very light text on body indicates dark theme even with dark bg images
    let lightText = false;
    if (document.body) {
      const fg = Color.parseColor(window.getComputedStyle(document.body).color);
      if (fg && Color.relativeLuminance(fg) > 0.62) {
        lightText = true;
      }
    }

    return {
      samples,
      darkCount,
      lightCount,
      avgLum: samples > 0 ? avgLumSum / samples : 1,
      minLum,
      lightText
    };
  }

  /**
   * Checks explicit dark theme attributes used by popular sites (GitHub, YouTube, X, Tailwind, Bootstrap, etc.).
   */
  function hasExplicitDarkAttribute() {
    const html = document.documentElement;
    const body = document.body;
    const targets = [html, body].filter(Boolean);
    for (const el of targets) {
      const themeAttr = (el.getAttribute('data-theme') || el.getAttribute('data-color-mode') || el.getAttribute('data-bs-theme') || '').toLowerCase();
      if (themeAttr === 'dark' || themeAttr === 'midnight' || themeAttr === 'dim' || themeAttr === 'black') {
        return true;
      }
      if (el.hasAttribute('dark') && el.getAttribute('dark') !== 'false') {
        return true;
      }
      const cls = typeof el.className === 'string' ? el.className.toLowerCase() : '';
      if (/\b(dark|dark-theme|theme-dark|mode-dark|night-mode)\b/.test(cls)) {
        // Ensure it's not light class overriding
        if (!/\b(light|light-theme|theme-light)\b/.test(cls)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Runs native dark mode detection while temporarily ignoring NoirFlow's own injected styles.
   * Returns { isNativeDark: boolean, confidence: string, signals: object }
   */
  function detect() {
    const html = document.documentElement;
    if (!html) return { isNativeDark: false, confidence: 'none', signals: {} };

    // Temporarily disable NoirFlow styles/shield during clean sampling to prevent self-detection
    const shieldEl = document.getElementById('noirflow-early-shield');
    const engineStyles = Array.from(document.querySelectorAll('style[data-noirflow]'));
    const prevDisabled = engineStyles.map((s) => s.disabled);
    const shieldWasDisabled = shieldEl ? shieldEl.disabled : false;
    if (shieldEl) shieldEl.disabled = true;
    engineStyles.forEach((s) => {
      s.disabled = true;
    });

    // If our dynamic engine previously mutated inline styles, check via data attributes
    const hadInlineEngine = html.getAttribute('data-noirflow-engine') === 'dynamic';
    let signals;
    try {
      const meta = parseMetaColorScheme();
      const computedSchemeDark = !hadInlineEngine && hasComputedDarkColorScheme();
      const mediaRulesDark = hasActiveDarkMediaRules();
      const attrDark = hasExplicitDarkAttribute();
      const lum = sampleContainerLuminance();
      signals = {
        metaDarkOnly: meta.darkOnly,
        metaDeclaresDark: meta.declaresDark,
        computedSchemeDark,
        mediaRulesDark,
        attrDark,
        lum
      };
    } finally {
      if (shieldEl) shieldEl.disabled = shieldWasDisabled;
      engineStyles.forEach((s, idx) => {
        s.disabled = prevDisabled[idx];
      });
    }

    // Scoring logic (avoids false positives on sites that only declare meta light-dark without actually turning dark)
    let isNativeDark = false;
    let confidence = 'none';

    if (signals.metaDarkOnly) {
      isNativeDark = true;
      confidence = 'meta-dark-only';
    } else if (!hadInlineEngine && signals.lum.samples > 0 && signals.lum.avgLum < 0.22 && signals.lum.lightText) {
      isNativeDark = true;
      confidence = 'computed-luminance';
    } else if (!hadInlineEngine && signals.lum.samples > 0 && signals.lum.darkCount > signals.lum.lightCount && signals.lum.avgLum < 0.20) {
      isNativeDark = true;
      confidence = 'computed-dark-containers';
    } else if (signals.attrDark && (!hadInlineEngine ? signals.lum.avgLum < 0.45 || signals.lum.samples === 0 : true)) {
      isNativeDark = true;
      confidence = 'dark-attribute';
    } else if (signals.computedSchemeDark && (signals.lum.avgLum < 0.30 || signals.lum.lightText)) {
      isNativeDark = true;
      confidence = 'color-scheme-plus-luminance';
    } else if (signals.mediaRulesDark && signals.lum.avgLum < 0.28) {
      isNativeDark = true;
      confidence = 'media-query-plus-luminance';
    }

    return { isNativeDark, confidence, signals };
  }

  root.NoirFlowDetector = { detect };
})(typeof globalThis !== 'undefined' ? globalThis : window);
