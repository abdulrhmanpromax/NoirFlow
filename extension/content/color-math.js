/**
 * NoirFlow — Perceptual Color Math & WCAG 2.1 Contrast Engine
 * Supports Hex, RGB/RGBA, HSL/HSLA, and common CSS named colors.
 * Pure local math, zero external dependencies.
 */
(function (root) {
  'use strict';

  if (root.NoirFlowColor) return;

  const NAMED_COLORS = {
    transparent: [0, 0, 0, 0],
    black: [0, 0, 0, 1],
    white: [255, 255, 255, 1],
    whitesmoke: [245, 245, 245, 1],
    ghostwhite: [248, 248, 255, 1],
    snow: [255, 250, 250, 1],
    ivory: [255, 255, 240, 1],
    floralwhite: [255, 250, 240, 1],
    aliceblue: [240, 248, 255, 1],
    azure: [240, 255, 255, 1],
    mintcream: [245, 255, 250, 1],
    honeydew: [240, 255, 240, 1],
    lavender: [230, 230, 250, 1],
    lavenderblush: [255, 240, 245, 1],
    mistyrose: [255, 228, 225, 1],
    seashell: [255, 245, 238, 1],
    linen: [250, 240, 230, 1],
    oldlace: [253, 245, 230, 1],
    beige: [245, 245, 220, 1],
    cornsilk: [255, 248, 220, 1],
    lightyellow: [255, 255, 224, 1],
    lightcyan: [224, 255, 255, 1],
    gainsboro: [220, 220, 220, 1],
    lightgray: [211, 211, 211, 1],
    lightgrey: [211, 211, 211, 1],
    silver: [192, 192, 192, 1],
    darkgray: [169, 169, 169, 1],
    darkgrey: [169, 169, 169, 1],
    gray: [128, 128, 128, 1],
    grey: [128, 128, 128, 1],
    dimgray: [105, 105, 105, 1],
    dimgrey: [105, 105, 105, 1],
    slategray: [112, 128, 144, 1],
    slategrey: [112, 128, 144, 1],
    darkslategray: [47, 79, 79, 1],
    darkslategrey: [47, 79, 79, 1],
    charcoal: [54, 69, 79, 1],
    red: [255, 0, 0, 1],
    darkred: [139, 0, 0, 1],
    crimson: [220, 20, 60, 1],
    blue: [0, 0, 255, 1],
    navy: [0, 0, 128, 1],
    darkblue: [0, 0, 139, 1],
    mediumblue: [0, 0, 205, 1],
    royalblue: [65, 105, 225, 1],
    dodgerblue: [30, 144, 255, 1],
    steelblue: [70, 130, 180, 1],
    green: [0, 128, 0, 1],
    darkgreen: [0, 100, 0, 1],
    teal: [0, 128, 128, 1],
    purple: [128, 0, 128, 1],
    indigo: [75, 0, 130, 1],
    orange: [255, 165, 0, 1],
    darkorange: [255, 140, 0, 1],
    brown: [165, 42, 42, 1],
    maroon: [128, 0, 0, 1],
    gold: [255, 215, 0, 1],
    yellow: [255, 255, 0, 1],
    cyan: [0, 255, 255, 1],
    magenta: [255, 0, 255, 1]
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function parseChannel(raw, maxVal) {
    const s = raw.trim();
    if (s.endsWith('%')) {
      return clamp((parseFloat(s) / 100) * maxVal, 0, maxVal);
    }
    return clamp(parseFloat(s), 0, maxVal);
  }

  /**
   * Parses a CSS color string into { r, g, b, a } (r/g/b in 0..255, a in 0..1), or null.
   */
  function parseColor(input) {
    if (!input || typeof input !== 'string') return null;
    const str = input.trim().toLowerCase();
    if (!str || str === 'inherit' || str === 'initial' || str === 'unset' || str === 'currentcolor' || str === 'none') {
      return null;
    }

    if (NAMED_COLORS[str]) {
      const [r, g, b, a] = NAMED_COLORS[str];
      return { r, g, b, a };
    }

    if (str[0] === '#') {
      const hex = str.slice(1);
      if (hex.length === 3 || hex.length === 4) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
        if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) || Number.isNaN(a)) return null;
        return { r, g, b, a };
      }
      if (hex.length === 6 || hex.length === 8) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) || Number.isNaN(a)) return null;
        return { r, g, b, a };
      }
      return null;
    }

    const rgbMatch = /^rgba?\(([^)]+)\)$/.exec(str);
    if (rgbMatch) {
      const inner = rgbMatch[1].replace(/\//g, ' ').trim();
      const parts = inner.split(/[\s,]+/).filter(Boolean);
      if (parts.length < 3) return null;
      const r = parseChannel(parts[0], 255);
      const g = parseChannel(parts[1], 255);
      const b = parseChannel(parts[2], 255);
      let a = 1;
      if (parts.length >= 4) {
        a = parts[3].endsWith('%') ? clamp(parseFloat(parts[3]) / 100, 0, 1) : clamp(parseFloat(parts[3]), 0, 1);
      }
      if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || !Number.isFinite(a)) return null;
      return { r: Math.round(r), g: Math.round(g), b: Math.round(b), a };
    }

    const hslMatch = /^hsla?\(([^)]+)\)$/.exec(str);
    if (hslMatch) {
      const inner = hslMatch[1].replace(/\//g, ' ').trim();
      const parts = inner.split(/[\s,]+/).filter(Boolean);
      if (parts.length < 3) return null;
      let h = parseFloat(parts[0]);
      if (parts[0].endsWith('turn')) h *= 360;
      else if (parts[0].endsWith('rad')) h *= 180 / Math.PI;
      else if (parts[0].endsWith('grad')) h *= 0.9;
      const s = clamp(parseFloat(parts[1]) / 100, 0, 1);
      const l = clamp(parseFloat(parts[2]) / 100, 0, 1);
      let a = 1;
      if (parts.length >= 4) {
        a = parts[3].endsWith('%') ? clamp(parseFloat(parts[3]) / 100, 0, 1) : clamp(parseFloat(parts[3]), 0, 1);
      }
      if (!Number.isFinite(h) || !Number.isFinite(s) || !Number.isFinite(l) || !Number.isFinite(a)) return null;
      const rgb = hslToRgb(h, s, l);
      return { r: rgb.r, g: rgb.g, b: rgb.b, a };
    }

    // Modern CSS color(srgb r g b / a) fallback
    const colorSrgbMatch = /^color\(srgb\s+([^)]+)\)$/.exec(str);
    if (colorSrgbMatch) {
      const inner = colorSrgbMatch[1].replace(/\//g, ' ').trim();
      const parts = inner.split(/\s+/).filter(Boolean);
      if (parts.length >= 3) {
        const r = Math.round(clamp(parseFloat(parts[0]), 0, 1) * 255);
        const g = Math.round(clamp(parseFloat(parts[1]), 0, 1) * 255);
        const b = Math.round(clamp(parseFloat(parts[2]), 0, 1) * 255);
        const a = parts.length >= 4 ? clamp(parseFloat(parts[3]), 0, 1) : 1;
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) && Number.isFinite(a)) {
          return { r, g, b, a };
        }
      }
    }

    return null;
  }

  function rgbToHsl(r, g, b) {
    const rn = clamp(r / 255, 0, 1);
    const gn = clamp(g / 255, 0, 1);
    const bn = clamp(b / 255, 0, 1);
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
    }
    return { h: (h + 360) % 360, s, l };
  }

  function hslToRgb(h, s, l) {
    const hn = (((h % 360) + 360) % 360) / 360;
    const sn = clamp(s, 0, 1);
    const ln = clamp(l, 0, 1);
    if (sn === 0) {
      const v = Math.round(ln * 255);
      return { r: v, g: v, b: v };
    }
    const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
    const p = 2 * ln - q;
    const hue2rgb = (t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    return {
      r: Math.round(hue2rgb(hn + 1 / 3) * 255),
      g: Math.round(hue2rgb(hn) * 255),
      b: Math.round(hue2rgb(hn - 1 / 3) * 255)
    };
  }

  function linearize(channel) {
    const c = clamp(channel / 255, 0, 1);
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  /**
   * WCAG 2.1 relative luminance (0.0 black .. 1.0 white).
   */
  function relativeLuminance(color) {
    if (!color) return 0;
    return 0.2126 * linearize(color.r) + 0.7152 * linearize(color.g) + 0.0722 * linearize(color.b);
  }

  /**
   * WCAG 2.1 contrast ratio (1.0 .. 21.0).
   */
  function contrastRatio(c1, c2) {
    const l1 = relativeLuminance(c1);
    const l2 = relativeLuminance(c2);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function mixRgb(c1, c2, t) {
    const k = clamp(t, 0, 1);
    return {
      r: Math.round(c1.r + (c2.r - c1.r) * k),
      g: Math.round(c1.g + (c2.g - c1.g) * k),
      b: Math.round(c1.b + (c2.b - c1.b) * k),
      a: (c1.a !== undefined ? c1.a : 1) + ((c2.a !== undefined ? c2.a : 1) - (c1.a !== undefined ? c1.a : 1)) * k
    };
  }

  function toCssColor(color) {
    if (!color) return '';
    const r = Math.round(clamp(color.r, 0, 255));
    const g = Math.round(clamp(color.g, 0, 255));
    const b = Math.round(clamp(color.b, 0, 255));
    const a = color.a === undefined ? 1 : clamp(color.a, 0, 1);
    if (a >= 0.995) {
      return `rgb(${r}, ${g}, ${b})`;
    }
    return `rgba(${r}, ${g}, ${b}, ${Math.round(a * 1000) / 1000})`;
  }

  function toHex(color) {
    const h = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
    return `#${h(color.r)}${h(color.g)}${h(color.b)}`;
  }

  /**
   * Adjusts foreground color lightness until it satisfies minimum WCAG contrast ratio against bg.
   * Preserves hue for chromatic accents/links.
   */
  function ensureContrast(fg, bg, minRatio, fallbackLightHex) {
    if (!fg || !bg) return fg;
    const ratio = contrastRatio(fg, bg);
    if (ratio >= minRatio) return fg;

    const hsl = rgbToHsl(fg.r, fg.g, fg.b);
    const bgLum = relativeLuminance(bg);
    const brighten = bgLum < 0.45;
    let best = { ...fg };
    let low = brighten ? hsl.l : 0;
    let high = brighten ? 0.96 : hsl.l;

    // Slight desaturation prevents neon vibration on dark backgrounds
    const targetSat = brighten && hsl.s > 0.7 ? Math.max(0.45, hsl.s * 0.85) : hsl.s;

    for (let i = 0; i < 12; i++) {
      const mid = (low + high) / 2;
      const rgb = hslToRgb(hsl.h, targetSat, mid);
      const cand = { r: rgb.r, g: rgb.g, b: rgb.b, a: fg.a === undefined ? 1 : fg.a };
      if (contrastRatio(cand, bg) >= minRatio) {
        best = cand;
        if (brighten) high = mid;
        else low = mid;
      } else {
        if (brighten) low = mid;
        else high = mid;
      }
    }

    if (contrastRatio(best, bg) < minRatio && fallbackLightHex) {
      const fb = parseColor(fallbackLightHex);
      if (fb) return { r: fb.r, g: fb.g, b: fb.b, a: fg.a === undefined ? 1 : fg.a };
    }
    return best;
  }

  /**
   * Maps a surface background color to NoirFlow's layered dark elevation system.
   * levelHint: 0 (page canvas), 1 (section), 2 (card/control), 3 (header/modal/popover)
   */
  function mapSurfaceColor(color, themeColors, levelHint) {
    if (!color || color.a <= 0.04) return null;
    const lum = relativeLuminance(color);
    const hsl = rgbToHsl(color.r, color.g, color.b);

    // Already dark surface? Keep subtle harmony if almost pure black or leave tinted dark cards intact
    if (lum < 0.14) {
      return null;
    }

    const baseBg = themeColors.bg;
    const surface = themeColors.surface;
    const elevated = themeColors.surfaceElevated;

    // Chromatic accent surfaces (e.g., blue primary buttons, red alert badges, green success pills)
    if (hsl.s >= 0.28 && lum < 0.82 && levelHint !== 0) {
      const newL = clamp(hsl.l * 0.56, 0.22, 0.46);
      const newS = clamp(hsl.s * 0.9, 0.22, 0.82);
      const rgb = hslToRgb(hsl.h, newS, newL);
      return { r: rgb.r, g: rgb.g, b: rgb.b, a: color.a };
    }

    // Light pastel tint surface (e.g., callout boxes, soft blue/amber badges)
    if (hsl.s >= 0.16 && lum >= 0.82 && levelHint !== 0) {
      const tinted = hslToRgb(hsl.h, clamp(hsl.s * 0.55, 0.16, 0.48), 0.19);
      return { ...mixRgb(surface, tinted, 0.65), a: color.a };
    }

    // Neutral light backgrounds mapped into crisp layered dark surfaces
    let target;
    if (levelHint === 0) {
      target = baseBg;
    } else if (levelHint === 3) {
      target = elevated;
    } else if (levelHint === 2) {
      target = surface;
    } else if (lum >= 0.92) {
      target = mixRgb(baseBg, surface, 0.35);
    } else if (lum >= 0.72) {
      target = surface;
    } else {
      target = mixRgb(surface, elevated, 0.55);
    }

    // Preserve a hint of the theme's tone and original alpha
    if (hsl.s > 0.05 && hsl.s < 0.18 && levelHint !== 0) {
      const hint = hslToRgb(hsl.h, Math.min(hsl.s, 0.2), 0.16);
      target = mixRgb(target, hint, 0.22);
    }

    return { r: target.r, g: target.g, b: target.b, a: color.a < 0.99 ? Math.max(color.a, 0.78) : 1 };
  }

  /**
   * Maps a foreground/text color to dark-mode readable color, preserving link/brand hues.
   */
  function mapTextColor(color, bgColor, themeColors, options) {
    if (!color) return null;
    const opts = options || {};
    const minRatio = opts.minRatio || 4.5;
    const isLink = Boolean(opts.isLink);
    const hsl = rgbToHsl(color.r, color.g, color.b);

    // Chromatic text (links, colored labels, status text)
    if (isLink || (hsl.s >= 0.28 && relativeLuminance(color) < 0.65)) {
      const candidateRgb =
        isLink && hsl.s < 0.22
          ? themeColors.accent
          : hslToRgb(hsl.h, clamp(hsl.s * 0.92, 0.35, 0.85), Math.max(hsl.l, 0.68));
      const candidate = { r: candidateRgb.r, g: candidateRgb.g, b: candidateRgb.b, a: color.a };
      return ensureContrast(candidate, bgColor, minRatio, toHex(themeColors.accent));
    }

    const lum = relativeLuminance(color);
    // Already light enough with sufficient contrast? Keep it!
    if (lum > 0.45 && contrastRatio(color, bgColor) >= minRatio) {
      return null;
    }

    // Map dark neutral text -> crisp primary or muted theme text
    const target = lum < 0.18 ? themeColors.text : mixRgb(themeColors.text, themeColors.textMuted, clamp((lum - 0.15) / 0.4, 0, 0.95));
    const result = ensureContrast(
      { r: target.r, g: target.g, b: target.b, a: color.a === undefined ? 1 : color.a },
      bgColor,
      minRatio,
      toHex(themeColors.text)
    );
    return result;
  }

  /**
   * Maps harsh light borders into subtle elevated dark borders with non-text contrast.
   */
  function mapBorderColor(color, themeColors) {
    if (!color || color.a <= 0.04) return null;
    const hsl = rgbToHsl(color.r, color.g, color.b);
    const lum = relativeLuminance(color);

    if (hsl.s >= 0.32 && lum < 0.7) {
      const rgb = hslToRgb(hsl.h, clamp(hsl.s * 0.78, 0.28, 0.7), clamp(Math.max(hsl.l, 0.42), 0.35, 0.58));
      return { r: rgb.r, g: rgb.g, b: rgb.b, a: Math.max(color.a, 0.65) };
    }

    if (lum >= 0.52) {
      return { ...themeColors.border, a: color.a < 0.99 ? Math.max(color.a, 0.55) : 0.9 };
    }
    return null;
  }

  function themeToRgb(theme) {
    const bg = parseColor(theme.bg) || { r: 18, g: 18, b: 20, a: 1 };
    const surface = parseColor(theme.surface) || { r: 28, g: 28, b: 31, a: 1 };
    const surfaceElevated = parseColor(theme.surfaceElevated) || mixRgb(surface, { r: 255, g: 255, b: 255, a: 1 }, 0.06);
    const text = parseColor(theme.text) || { r: 234, g: 234, b: 239, a: 1 };
    const textMuted = parseColor(theme.textMuted) || mixRgb(text, bg, 0.35);
    const border = parseColor(theme.border) || mixRgb(surface, text, 0.16);
    const accent = parseColor(theme.accent) || { r: 124, g: 156, b: 255, a: 1 };
    return { bg, surface, surfaceElevated, text, textMuted, border, accent };
  }

  root.NoirFlowColor = {
    parseColor,
    rgbToHsl,
    hslToRgb,
    relativeLuminance,
    contrastRatio,
    mixRgb,
    toCssColor,
    toHex,
    ensureContrast,
    mapSurfaceColor,
    mapTextColor,
    mapBorderColor,
    themeToRgb
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
