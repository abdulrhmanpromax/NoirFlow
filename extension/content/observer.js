/**
 * NoirFlow — Coordinator, Throttled rAF MutationObserver, SPA Hook & Open Shadow DOM Piercer
 * Guarantees zero flash handoff, instant live toggles, minimal CPU/battery usage, and zero loops.
 */
(function () {
  'use strict';

  if (window.__noirflowObserverMounted) return;
  window.__noirflowObserverMounted = true;

  const Config = window.NoirFlowConfig;
  const Detector = window.NoirFlowDetector;
  const DynamicEngine = window.NoirFlowDynamicEngine;
  const FilterEngine = window.NoirFlowFilterEngine;
  const Shield = window.__noirflowShield;

  if (!Config || !Detector || !DynamicEngine || !FilterEngine) {
    if (Shield) Shield.release();
    return;
  }

  const api = Config.getApi();
  const hostname = Config.normalizeHostname(window.location.href);

  let latestState = null;
  let lastNativeDark = false;
  let lastConfidence = 'none';
  let activeEngine = 'none'; // 'none' | 'dynamic' | 'filter'
  let activeReason = 'autoOff';
  let mutationObserver = null;
  let pendingNodes = new Set();
  let rafScheduled = false;
  let isApplying = false;
  let spaTimer = null;

  const discoveredShadowRoots = []; // WeakRef<ShadowRoot>[]
  const shadowObservers = new WeakSet();

  function trackShadowRoot(sr) {
    if (!sr || sr.mode !== 'open') return;
    discoveredShadowRoots.push(typeof WeakRef !== 'undefined' ? new WeakRef(sr) : sr);
    observeShadowRoot(sr);
    if (activeEngine === 'dynamic') {
      DynamicEngine.registerShadowRoot(sr);
    }
  }

  function getAliveShadowRoots() {
    const out = [];
    for (let i = discoveredShadowRoots.length - 1; i >= 0; i--) {
      const ref = discoveredShadowRoots[i];
      const sr = typeof WeakRef !== 'undefined' && ref instanceof WeakRef ? ref.deref() : ref;
      if (sr && sr.host && sr.host.isConnected) {
        out.push(sr);
      } else {
        discoveredShadowRoots.splice(i, 1);
      }
    }
    return out;
  }

  function patchAttachShadow() {
    const proto = Element && Element.prototype;
    if (!proto || !proto.attachShadow || proto.attachShadow.__noirflowPatched) return;
    const orig = proto.attachShadow;
    const wrapped = function attachShadow(init) {
      const sr = orig.call(this, init);
      try {
        if (sr && sr.mode === 'open') {
          trackShadowRoot(sr);
          queueNode(sr.host);
        }
      } catch (_err) {
        // Ignore safely
      }
      return sr;
    };
    wrapped.__noirflowPatched = true;
    proto.attachShadow = wrapped;
  }

  function queueNode(node) {
    if (!node || isApplying) return;
    if (node.nodeType === 1) {
      if (node.hasAttribute && node.hasAttribute('data-noirflow')) return;
      pendingNodes.add(node);
    } else if (node.nodeType === 11 && node.host) {
      pendingNodes.add(node.host);
    }
    scheduleFlush();
  }

  function scheduleFlush() {
    if (rafScheduled || activeEngine !== 'dynamic') return;
    rafScheduled = true;
    window.requestAnimationFrame(() => {
      rafScheduled = false;
      if (activeEngine !== 'dynamic' || pendingNodes.size === 0) {
        pendingNodes.clear();
        return;
      }
      const batch = Array.from(pendingNodes);
      pendingNodes.clear();
      isApplying = true;
      try {
        DynamicEngine.processBatch(batch);
      } finally {
        isApplying = false;
      }
    });
  }

  function observeShadowRoot(sr) {
    if (!sr || shadowObservers.has(sr)) return;
    shadowObservers.add(sr);
    try {
      const mo = new MutationObserver((mutations) => {
        if (isApplying || activeEngine !== 'dynamic') return;
        for (const m of mutations) {
          if (m.type === 'childList') {
            m.addedNodes.forEach((n) => queueNode(n));
          }
        }
      });
      mo.observe(sr, { childList: true, subtree: true });
    } catch (_err) {
      // Ignore safely
    }
  }

  function startMutationObserver() {
    if (mutationObserver) return;
    const target = document.documentElement;
    if (!target) return;

    mutationObserver = new MutationObserver((mutations) => {
      if (isApplying) return;
      let sawDarkAttrChange = false;
      for (const m of mutations) {
        if (m.type === 'childList') {
          if (activeEngine === 'dynamic') {
            m.addedNodes.forEach((n) => queueNode(n));
          }
        } else if (m.type === 'attributes') {
          // Ignore NoirFlow's own attribute mutations to prevent infinite feedback loops
          if (m.attributeName && m.attributeName.startsWith('data-noirflow')) continue;
          if (
            m.target === document.documentElement ||
            m.target === document.body
          ) {
            if (
              m.attributeName === 'class' ||
              m.attributeName === 'data-theme' ||
              m.attributeName === 'data-color-mode' ||
              m.attributeName === 'data-bs-theme' ||
              m.attributeName === 'dark'
            ) {
              sawDarkAttrChange = true;
            }
          }
          if (activeEngine === 'dynamic' && m.attributeName === 'class') {
            queueNode(m.target);
          }
        }
      }
      if (sawDarkAttrChange) {
        // Site switched its own theme dynamically (e.g., native dark toggle) — re-evaluate smoothly
        window.clearTimeout(spaTimer);
        spaTimer = window.setTimeout(() => evaluateAndApply(true), 80);
      }
    });

    mutationObserver.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-color-mode', 'data-bs-theme', 'dark']
    });
  }

  function stopMutationObserver() {
    if (mutationObserver) {
      mutationObserver.disconnect();
      mutationObserver = null;
    }
    pendingNodes.clear();
  }

  function systemPrefersDark() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function teardownAll() {
    isApplying = true;
    try {
      stopMutationObserver();
      DynamicEngine.teardown();
      FilterEngine.teardown();
      activeEngine = 'none';
    } finally {
      isApplying = false;
    }
  }

  function syncShieldCache(cfg, isNativeDark) {
    if (!Shield) return;
    Shield.writeCache({
      enabled: cfg.enabled,
      bg: cfg.theme.bg,
      text: cfg.theme.text,
      nativeDark: isNativeDark,
      forceDark: cfg.forceDark,
      ts: Date.now()
    });
  }

  function evaluateAndApply(forceRedetect) {
    if (!latestState) return;
    const cfg = Config.resolveSiteConfig(latestState, hostname, systemPrefersDark());

    // Wait until body exists before final native-dark luminance check (shield protects first paint)
    const domReady = Boolean(document.body);
    let nativeDetected = lastNativeDark;
    if (domReady && (forceRedetect || !lastConfidence || lastConfidence === 'none' || cfg.enabled)) {
      const det = Detector.detect();
      nativeDetected = det.isNativeDark;
      lastNativeDark = det.isNativeDark;
      lastConfidence = det.confidence;
    }

    syncShieldCache(cfg, nativeDetected);

    if (!cfg.enabled) {
      activeReason = cfg.reason;
      teardownAll();
      if (Shield) Shield.release();
      return;
    }

    if (nativeDetected && cfg.respectNativeDark && !cfg.forceDark) {
      activeReason = 'nativeDark';
      teardownAll();
      if (Shield) Shield.release();
      return;
    }

    activeReason = 'active';
    const aliveShadows = getAliveShadowRoots();

    isApplying = true;
    try {
      if (cfg.engine === 'filter') {
        DynamicEngine.teardown();
        FilterEngine.apply(cfg, aliveShadows);
        activeEngine = 'filter';
        stopMutationObserver();
      } else {
        FilterEngine.teardown();
        DynamicEngine.apply(cfg, aliveShadows);
        activeEngine = 'dynamic';
        startMutationObserver();
      }
    } finally {
      isApplying = false;
      // Smooth handoff: release early pre-paint shield only AFTER engine styles are live
      if (Shield && domReady) {
        Shield.release();
      }
    }
  }

  function hookSpaNavigation() {
    const notify = () => {
      window.clearTimeout(spaTimer);
      spaTimer = window.setTimeout(() => {
        if (activeEngine === 'dynamic') {
          DynamicEngine.reprocessLogos();
          evaluateAndApply(true);
        } else {
          evaluateAndApply(true);
        }
      }, 140);
    };

    try {
      const origPush = history.pushState;
      const origReplace = history.replaceState;
      if (origPush && !origPush.__noirflowPatched) {
        const wrappedPush = function pushState() {
          const ret = origPush.apply(this, arguments);
          notify();
          return ret;
        };
        wrappedPush.__noirflowPatched = true;
        history.pushState = wrappedPush;
      }
      if (origReplace && !origReplace.__noirflowPatched) {
        const wrappedReplace = function replaceState() {
          const ret = origReplace.apply(this, arguments);
          notify();
          return ret;
        };
        wrappedReplace.__noirflowPatched = true;
        history.replaceState = wrappedReplace;
      }
    } catch (_err) {
      // Ignore in restricted contexts
    }

    window.addEventListener('popstate', notify, { passive: true });
    window.addEventListener('hashchange', notify, { passive: true });
  }

  function getStatusSnapshot() {
    const cfg = latestState ? Config.resolveSiteConfig(latestState, hostname, systemPrefersDark()) : null;
    return {
      ok: true,
      hostname,
      active: activeEngine !== 'none',
      engine: activeEngine,
      reason: activeReason,
      nativeDark: lastNativeDark,
      confidence: lastConfidence,
      siteMode: cfg ? cfg.siteMode : 'follow',
      themeId: cfg ? cfg.themeId : 'charcoal'
    };
  }

  // Listen to live messages from popup/options/background
  if (api && api.runtime && api.runtime.onMessage) {
    api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message !== 'object') return false;
      if (message.type === 'NOIRFLOW_GET_STATUS') {
        sendResponse(getStatusSnapshot());
        return false;
      }
      if (message.type === 'NOIRFLOW_APPLY_STATE' && message.state) {
        latestState = Config.normalizeState(message.state);
        evaluateAndApply(true);
        sendResponse(getStatusSnapshot());
        return false;
      }
      if (message.type === 'NOIRFLOW_FORCE_REDETECT') {
        evaluateAndApply(true);
        sendResponse(getStatusSnapshot());
        return false;
      }
      return false;
    });
  }

  // Listen to storage.local changes so toggling from another tab/popup updates live instantly
  if (api && api.storage && api.storage.onChanged) {
    api.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      const key = Config.APP_CONFIG.storageKey;
      if (changes[key]) {
        latestState = Config.normalizeState(changes[key].newValue);
        evaluateAndApply(true);
      }
    });
  }

  // Listen to macOS system appearance changes live
  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSchemeChange = () => evaluateAndApply(true);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onSchemeChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(onSchemeChange);
    }
  }

  // Patch Shadow DOM + SPA hooks immediately at document_start
  patchAttachShadow();
  hookSpaNavigation();

  async function bootstrap() {
    try {
      latestState = await Config.loadState();
    } catch (_err) {
      latestState = Config.normalizeState(Config.DEFAULT_STATE);
    }

    if (document.readyState === 'loading') {
      // Wait for initial DOM parse so body/stylesheets exist for accurate detection & styling
      document.addEventListener(
        'DOMContentLoaded',
        () => {
          evaluateAndApply(true);
        },
        { once: true }
      );
      // Also run once after full load to catch late-loading logos & cross-sheet transitions
      window.addEventListener(
        'load',
        () => {
          if (activeEngine === 'dynamic') {
            DynamicEngine.reprocessLogos();
            evaluateAndApply(false);
          } else {
            evaluateAndApply(true);
          }
        },
        { once: true }
      );
    } else {
      evaluateAndApply(true);
      if (document.readyState !== 'complete') {
        window.addEventListener(
          'load',
          () => {
            if (activeEngine === 'dynamic') DynamicEngine.reprocessLogos();
            evaluateAndApply(true);
          },
          { once: true }
        );
      }
    }
  }

  // Expose minimal debug/test hook for tests/test-bench.html
  window.__noirflowDebug = {
    getStatus: getStatusSnapshot,
    redetect: () => evaluateAndApply(true),
    applyState: (state) => {
      latestState = Config.normalizeState(state);
      evaluateAndApply(true);
      return getStatusSnapshot();
    },
    teardown: teardownAll
  };

  bootstrap();
})();
