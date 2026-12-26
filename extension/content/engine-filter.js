/**
 * NoirFlow — Secondary Safe Filter Fallback Engine
 * GPU-friendly calibrated invert + hue-rotate(180deg) with automatic counter-inversion
 * protection for images, videos, pictures, canvases, iframes, and photographic backgrounds.
 */
(function (root) {
  'use strict';

  if (root.NoirFlowFilterEngine) return;

  const STYLE_ID = 'noirflow-filter-style';
  let active = false;
  let currentShadowRoots = [];

  function buildCss(config) {
    const brightness = (config.brightness || 100) / 100;
    const contrast = (config.contrast || 100) / 100;
    const dim = (config.imageDimming !== undefined ? config.imageDimming : 92) / 100;
    const themeBg = (config.theme && config.theme.bg) || '#121214';

    // Mildly soften pure inversion intensity per theme mood
    const invertAmt = config.themeId === 'oled' ? 1 : config.themeId === 'sepia' ? 0.91 : 0.94;
    const sepiaAmt = config.themeId === 'sepia' ? 0.14 : 0;

    const rootFilter = [
      `invert(${invertAmt})`,
      'hue-rotate(180deg)',
      `brightness(${brightness.toFixed(2)})`,
      `contrast(${contrast.toFixed(2)})`,
      sepiaAmt > 0 ? `sepia(${sepiaAmt})` : ''
    ]
      .filter(Boolean)
      .join(' ');

    const counterFilter = `invert(1) hue-rotate(180deg) brightness(${dim.toFixed(2)})`;
    const hoverFilter = config.brightenOnHover ? `invert(1) hue-rotate(180deg) brightness(1)` : counterFilter;

    return `
/* NoirFlow Safe Filter Fallback Engine */
html[data-noirflow-engine="filter"] {
  color-scheme: dark !important;
  background-color: ${themeBg} !important;
  filter: ${rootFilter} !important;
}

/* Counter-invert media so photos, videos, canvases, and embeds look natural */
html[data-noirflow-engine="filter"] img,
html[data-noirflow-engine="filter"] video,
html[data-noirflow-engine="filter"] picture > source,
html[data-noirflow-engine="filter"] canvas,
html[data-noirflow-engine="filter"] iframe,
html[data-noirflow-engine="filter"] embed,
html[data-noirflow-engine="filter"] object,
html[data-noirflow-engine="filter"] [style*="background-image"] {
  filter: ${counterFilter} !important;
  transition: filter 160ms ease !important;
}

/* Avoid double-inverting nested media inside already-counter-inverted elements */
html[data-noirflow-engine="filter"] [style*="background-image"] img,
html[data-noirflow-engine="filter"] [style*="background-image"] video,
html[data-noirflow-engine="filter"] picture img {
  filter: brightness(${dim.toFixed(2)}) !important;
}

${
  config.brightenOnHover
    ? `
html[data-noirflow-engine="filter"] img:hover,
html[data-noirflow-engine="filter"] video:hover,
html[data-noirflow-engine="filter"] [style*="background-image"]:hover {
  filter: ${hoverFilter} !important;
}
`
    : ''
}

/* Preserve full-screen video playback */
html[data-noirflow-engine="filter"] video:fullscreen,
html[data-noirflow-engine="filter"] :-webkit-full-screen {
  filter: none !important;
}
`;
  }

  function apply(config, shadowRoots) {
    const html = document.documentElement;
    if (!html) return;

    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      style.setAttribute('data-noirflow', 'filter-engine');
      (document.head || html).appendChild(style);
    }
    style.textContent = buildCss(config);
    html.setAttribute('data-noirflow-engine', 'filter');
    html.setAttribute('data-noirflow-theme', config.themeId || 'charcoal');
    active = true;

    // Mirror media protection inside open Shadow DOM roots
    currentShadowRoots = Array.isArray(shadowRoots) ? shadowRoots : [];
    const dim = (config.imageDimming !== undefined ? config.imageDimming : 92) / 100;
    const shadowCss = `
img, video, canvas, iframe { filter: invert(1) hue-rotate(180deg) brightness(${dim.toFixed(2)}) !important; }
${config.brightenOnHover ? 'img:hover, video:hover { filter: invert(1) hue-rotate(180deg) brightness(1) !important; }' : ''}
`;
    for (const sr of currentShadowRoots) {
      if (!sr || !sr.host || !sr.host.isConnected) continue;
      let ss = sr.querySelector(`style#${STYLE_ID}`);
      if (!ss) {
        ss = document.createElement('style');
        ss.id = STYLE_ID;
        ss.setAttribute('data-noirflow', 'filter-shadow');
        sr.appendChild(ss);
      }
      ss.textContent = shadowCss;
    }
  }

  function teardown() {
    const style = document.getElementById(STYLE_ID);
    if (style && style.parentNode) style.parentNode.removeChild(style);

    for (const sr of currentShadowRoots) {
      try {
        const ss = sr && sr.querySelector(`style#${STYLE_ID}`);
        if (ss && ss.parentNode) ss.parentNode.removeChild(ss);
      } catch (_err) {
        // Ignore detached shadow root
      }
    }
    currentShadowRoots = [];

    const html = document.documentElement;
    if (html && html.getAttribute('data-noirflow-engine') === 'filter') {
      html.removeAttribute('data-noirflow-engine');
      html.removeAttribute('data-noirflow-theme');
    }
    active = false;
  }

  root.NoirFlowFilterEngine = {
    apply,
    teardown,
    isActive: () => active
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
