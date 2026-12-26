#!/usr/bin/env python3
"""
NoirFlow — Store Assets Generator (Microsoft Edge Add-ons & Mozilla AMO)
Zero third-party Python dependencies. Uses macOS built-ins (`sips`) and a local
Chromium-family headless browser (Brave / Chrome / Edge / Chromium) to render
pixel-exact PNG screenshots, including real captures of `tests/test-bench.html`
themed by NoirFlow's actual Smart Dynamic engine.

Outputs (never bundled into dist/*.zip):
  - store-assets/edge-logo-300x300.png
  - store-assets/amo-icon-128x128.png
  - store-assets/promo-small-440x280.png
  - store-assets/promo-large-1400x560.png
  - store-assets/screenshot-1-before-after-1280x800.png
  - store-assets/screenshot-2-themes-1280x800.png
  - store-assets/screenshot-3-popup-controls-1280x800.png
  - store-assets/screenshot-4-arabic-rtl-1280x800.png
"""

import base64
import os
import pathlib
import shutil
import struct
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
ICONS_DIR = EXT_DIR / "icons"
OUT_DIR = ROOT / "store-assets"
TEST_BENCH = ROOT / "tests" / "test-bench.html"

BROWSER_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
]


def find_browser() -> str:
    for p in BROWSER_CANDIDATES:
        if os.path.isfile(p) and os.access(p, os.X_OK):
            return p
    for name in ("google-chrome", "chromium", "chromium-browser", "brave-browser", "microsoft-edge"):
        found = shutil.which(name)
        if found:
            return found
    raise RuntimeError("No Chromium-based headless browser found for rendering store assets.")


def read_png_info(path: pathlib.Path) -> tuple[bool, int, int]:
    data = path.read_bytes()
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n":
        return False, 0, 0
    w, h = struct.unpack(">II", data[16:24])
    return True, w, h


def file_data_uri(path: pathlib.Path, mime: str) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def find_swiftc() -> str | None:
    if sys.platform != "darwin":
        return None
    return shutil.which("swiftc")


WK_SNAPSHOT_SWIFT = r"""
import AppKit
import Foundation
import WebKit

let args = CommandLine.arguments
guard args.count >= 5 else {
    fputs("Usage: wkshot <html_file> <out_png> <width> <height> [wait_ms]\n", stderr)
    exit(2)
}

let htmlPath = args[1]
let outPath = args[2]
let width = Int(args[3]) ?? 1280
let height = Int(args[4]) ?? 800
let waitMs = args.count >= 6 ? (Double(args[5]) ?? 350) : 350

final class ShotDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var webView: WKWebView!
    var window: NSWindow!
    let targetUrl = URL(fileURLWithPath: htmlPath)
    let outUrl = URL(fileURLWithPath: outPath)

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let frame = NSRect(x: 0, y: 0, width: width, height: height)
        webView = WKWebView(frame: frame, configuration: config)
        webView.navigationDelegate = self

        window = NSWindow(
            contentRect: frame,
            styleMask: [.borderless],
            backing: .buffered,
            defer: false
        )
        window.backgroundColor = .clear
        window.contentView = webView
        window.setFrameOrigin(NSPoint(x: -10000, y: -10000))
        window.orderBack(nil)

        webView.loadFileURL(targetUrl, allowingReadAccessTo: targetUrl.deletingLastPathComponent())

        DispatchQueue.main.asyncAfter(deadline: .now() + 15.0) {
            fputs("Timed out waiting for WKWebView render\n", stderr)
            exit(1)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        DispatchQueue.main.asyncAfter(deadline: .now() + waitMs / 1000.0) {
            let snapCfg = WKSnapshotConfiguration()
            snapCfg.rect = CGRect(x: 0, y: 0, width: width, height: height)
            snapCfg.snapshotWidth = NSNumber(value: width)
            webView.takeSnapshot(with: snapCfg) { image, error in
                if let error = error {
                    fputs("Snapshot error: \(error)\n", stderr)
                    exit(1)
                }
                guard let image = image else {
                    fputs("Snapshot returned nil image\n", stderr)
                    exit(1)
                }
                guard let rep = NSBitmapImageRep(
                    bitmapDataPlanes: nil,
                    pixelsWide: width,
                    pixelsHigh: height,
                    bitsPerSample: 8,
                    samplesPerPixel: 4,
                    hasAlpha: true,
                    isPlanar: false,
                    colorSpaceName: .deviceRGB,
                    bytesPerRow: 0,
                    bitsPerPixel: 0
                ) else {
                    fputs("Failed to allocate bitmap\n", stderr)
                    exit(1)
                }
                rep.size = NSSize(width: width, height: height)
                NSGraphicsContext.saveGraphicsState()
                NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
                image.draw(in: NSRect(x: 0, y: 0, width: width, height: height),
                           from: NSRect(origin: .zero, size: image.size),
                           operation: .copy,
                           fraction: 1.0)
                NSGraphicsContext.restoreGraphicsState()
                guard let png = rep.representation(using: .png, properties: [:]) else {
                    fputs("Failed to encode PNG\n", stderr)
                    exit(1)
                }
                do {
                    try png.write(to: self.outUrl)
                    exit(0)
                } catch {
                    fputs("Write error: \(error)\n", stderr)
                    exit(1)
                }
            }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fputs("Navigation failed: \(error)\n", stderr)
        exit(1)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fputs("Provisional navigation failed: \(error)\n", stderr)
        exit(1)
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let delegate = ShotDelegate()
app.delegate = delegate
app.run()
"""


def compile_wkshot(swiftc: str, work_dir: pathlib.Path) -> pathlib.Path:
    src = work_dir / "wkshot.swift"
    bin_path = work_dir / "wkshot"
    src.write_text(WK_SNAPSHOT_SWIFT, encoding="utf-8")
    subprocess.run([swiftc, "-O", str(src), "-o", str(bin_path)], check=True)
    return bin_path


def render_html_to_png(renderer: tuple[str, pathlib.Path | str], html: str, out_path: pathlib.Path, width: int, height: int, wait_ms: int = 350, tmp_dir: pathlib.Path | None = None) -> None:
    owns_tmp = tmp_dir is None
    work_dir = tmp_dir or pathlib.Path(tempfile.mkdtemp(prefix="noirflow-assets-"))
    html_file = work_dir / f"{out_path.stem}.html"
    html_file.write_text(html, encoding="utf-8")

    kind, binary = renderer
    if kind == "wkwebview":
        cmd = [str(binary), str(html_file), str(out_path), str(width), str(height), str(wait_ms)]
        subprocess.run(cmd, check=True, timeout=30)
    else:
        # Fallback for non-macOS systems using classic headless Chromium
        profile_dir = work_dir / f"profile-{out_path.stem}"
        profile_dir.mkdir(exist_ok=True)
        cmd = [
            str(binary),
            "--headless",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-background-networking",
            "--hide-scrollbars",
            "--disable-extensions",
            "--mute-audio",
            f"--user-data-dir={profile_dir}",
            f"--window-size={width},{height}",
            f"--screenshot={out_path}",
            html_file.as_uri(),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)

    ok, w, h = read_png_info(out_path)
    if not ok or w != width or h != height:
        # Normalize exact dimensions with sips if renderer adds any window chrome delta
        subprocess.run(["sips", "-c", str(height), str(width), str(out_path)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ok, w, h = read_png_info(out_path)
    if not ok or w != width or h != height:
        raise RuntimeError(f"Asset {out_path.name} has invalid dimensions {w}x{h} (expected {width}x{height})")

    if owns_tmp:
        shutil.rmtree(work_dir, ignore_errors=True)


def capture_test_bench(browser: str, out_path: pathlib.Path, dark: bool, work_dir: pathlib.Path) -> None:
    """Renders real `tests/test-bench.html` in light mode or themed by NoirFlow's real engine scripts."""
    src_html = TEST_BENCH.read_text(encoding="utf-8")

    if dark:
        scripts = []
        for rel in (
            "shared/config.js",
            "content/color-math.js",
            "content/detector.js",
            "content/engine-dynamic.js",
            "content/engine-filter.js",
        ):
            scripts.append((EXT_DIR / rel).read_text(encoding="utf-8"))
        bundle = "\n;\n".join(scripts)
        inject = f"""
<script>
{bundle}
window.addEventListener('DOMContentLoaded', () => {{
  const Cfg = window.NoirFlowConfig;
  const state = Cfg.normalizeState({{
    settings: {{ globalMode: 'on', activeThemeId: 'charcoal', engine: 'dynamic', imageDimming: 92, contrast: 100, brightness: 100, respectNativeDark: false, rescueLogos: true }},
    sites: {{}}
  }});
  const cfg = Cfg.resolveSiteConfig(state, 'example.com', true);
  window.NoirFlowDynamicEngine.apply(cfg, []);
  const statusEl = document.getElementById('status');
  if (statusEl) statusEl.textContent = 'Active · Smart Dynamic (Charcoal)';
}});
</script>
"""
        html = src_html.replace("</body>", inject + "\n</body>")
    else:
        html = src_html.replace("Initializing...", "Off (Light Page)")

    render_html_to_png(browser, html, out_path, 1280, 800, wait_ms=450, tmp_dir=work_dir)


BASE_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "SF Arabic", "Helvetica Neue", Arial, sans-serif'


def build_promo_small(icon_uri: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 440px; height: 280px; overflow: hidden;
    font-family: {BASE_FONT};
    background: radial-gradient(circle at 22% 45%, rgba(124,156,255,0.28), transparent 56%),
                radial-gradient(circle at 86% 82%, rgba(100,210,255,0.16), transparent 52%),
                linear-gradient(135deg, #161822 0%, #0C0E14 60%, #090A0F 100%);
    color: #F4F5FA;
    display: flex; align-items: center; justify-content: center;
  }}
  .wrap {{
    display: flex; flex-direction: column; align-items: center; text-align: center;
    gap: 14px; padding: 24px;
  }}
  .icon {{
    width: 82px; height: 82px; border-radius: 20px;
    box-shadow: 0 14px 36px rgba(0,0,0,0.55), 0 0 28px rgba(124,156,255,0.26);
  }}
  h1 {{ font-size: 38px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.05; }}
  .sub {{ font-size: 14.5px; color: #B7C0DA; font-weight: 500; }}
  .chips {{ display: flex; gap: 8px; margin-top: 2px; }}
  .chip {{
    font-size: 11px; font-weight: 600; color: #DDE3F5;
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.13);
    padding: 5px 10px; border-radius: 999px;
  }}
</style>
</head>
<body>
  <div class="wrap">
    <img class="icon" src="{icon_uri}" alt="NoirFlow">
    <h1>NoirFlow</h1>
    <div class="sub">Zero-Flash Adaptive Dark Mode</div>
    <div class="chips">
      <span class="chip">4 Themes</span>
      <span class="chip">EN · AR RTL</span>
      <span class="chip">100% Local</span>
    </div>
  </div>
</body>
</html>"""


def build_promo_large(icon_uri: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html {{ width: 1400px; height: 560px; overflow: hidden; margin: 0; padding: 0; }}
  body {{
    width: 1400px; height: 560px; overflow: hidden; margin: 0;
    font-family: {BASE_FONT};
    background: radial-gradient(circle at 18% 48%, rgba(124,156,255,0.28), transparent 44%),
                radial-gradient(circle at 82% 28%, rgba(100,210,255,0.18), transparent 42%),
                linear-gradient(125deg, #161925 0%, #0D0F16 55%, #07080C 100%);
    color: #F4F5FA;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 76px;
  }}
  .left {{ max-width: 620px; display: flex; flex-direction: column; gap: 20px; }}
  .brand {{ display: flex; align-items: center; gap: 20px; }}
  .brand img {{
    width: 84px; height: 84px; border-radius: 22px;
    box-shadow: 0 18px 40px rgba(0,0,0,0.58), 0 0 34px rgba(124,156,255,0.28);
  }}
  .brand span {{ font-size: 54px; font-weight: 800; letter-spacing: -0.035em; }}
  h2 {{ font-size: 32px; font-weight: 700; line-height: 1.2; color: #EAEFF9; letter-spacing: -0.02em; }}
  p {{ font-size: 18px; line-height: 1.5; color: #ABB6D3; max-width: 540px; }}
  .badges {{ display: flex; gap: 12px; margin-top: 6px; }}
  .badge {{
    font-size: 14px; font-weight: 600; color: #E8EDFA;
    background: rgba(255,255,255,0.075);
    border: 1px solid rgba(255,255,255,0.14);
    padding: 8px 16px; border-radius: 999px;
  }}
  .right {{
    position: relative; width: 560px; height: 420px;
    display: flex; align-items: center; justify-content: center;
  }}
  .mock-browser {{
    width: 520px; border-radius: 18px; overflow: hidden;
    background: #14161D;
    border: 1px solid rgba(255,255,255,0.12);
    box-shadow: 0 30px 70px rgba(0,0,0,0.68);
  }}
  .bar {{
    height: 40px; background: #1D202B; display: flex; align-items: center;
    padding: 0 16px; gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.07);
  }}
  .dot {{ width: 10px; height: 10px; border-radius: 50%; }}
  .url {{
    margin-left: 14px; flex: 1; height: 24px; border-radius: 6px;
    background: #12141B; color: #9DA7C2; font-size: 12px;
    display: flex; align-items: center; padding: 0 10px;
  }}
  .page {{ padding: 26px; display: flex; flex-direction: column; gap: 18px; background: #121214; }}
  .page-h {{ font-size: 23px; font-weight: 700; color: #EAEAEF; }}
  .page-p {{ font-size: 14px; color: #A7A7B3; line-height: 1.55; }}
  .grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }}
  .sw {{
    border-radius: 12px; padding: 14px; border: 1px solid rgba(255,255,255,0.10);
    display: flex; flex-direction: column; gap: 8px;
  }}
  .sw-title {{ font-size: 13px; font-weight: 700; }}
  .sw-meta {{ font-size: 11px; opacity: 0.78; font-family: ui-monospace, SFMono-Regular, monospace; }}
  .sw-bar {{ height: 6px; width: 60%; border-radius: 3px; }}
  .kbd {{
    position: absolute; bottom: 8px; right: 0;
    background: #1E2433; border: 1px solid rgba(124,156,255,0.35);
    padding: 10px 16px; border-radius: 12px;
    font-size: 14px; font-weight: 700; color: #DCE4FF;
    box-shadow: 0 14px 30px rgba(0,0,0,0.55);
  }}
</style>
</head>
<body>
  <div class="left">
    <div class="brand">
      <img src="{icon_uri}" alt="NoirFlow">
      <span>NoirFlow</span>
    </div>
    <h2>Comfortable, zero-flash dark mode for every website.</h2>
    <p>Smart semantic styling preserves images, detects native dark themes automatically, and puts per-site rules one shortcut away.</p>
    <div class="badges">
      <span class="badge">WCAG AA Contrast</span>
      <span class="badge">Per-Site Themes</span>
      <span class="badge">Zero Telemetry</span>
      <span class="badge">EN &amp; العربية RTL</span>
    </div>
  </div>
  <div class="right">
    <div class="mock-browser">
      <div class="bar">
        <span class="dot" style="background:#FF5F57"></span>
        <span class="dot" style="background:#FEBC2E"></span>
        <span class="dot" style="background:#28C840"></span>
        <div class="url">docs.example.com</div>
      </div>
      <div class="page">
        <div class="page-h">Adaptive Themes, Zero Glare</div>
        <div class="page-p">Choose from four carefully tuned dark palettes or build your own with live contrast checks.</div>
        <div class="grid">
          <div class="sw" style="background:#1C1C1F;color:#EAEAEF;border-color:#34343C;">
            <span class="sw-title">Noir Charcoal</span>
            <span class="sw-bar" style="background:#7C9CFF"></span>
            <span class="sw-meta">#121214 · 15.6:1</span>
          </div>
          <div class="sw" style="background:#000000;color:#F2F2F7;border-color:#2E2E33;">
            <span class="sw-title">Pure Black OLED</span>
            <span class="sw-bar" style="background:#64D2FF"></span>
            <span class="sw-meta">#000000 · 18.8:1</span>
          </div>
          <div class="sw" style="background:#1E293B;color:#E2E8F0;border-color:#384A63;">
            <span class="sw-title">Midnight Dim</span>
            <span class="sw-bar" style="background:#7DD3FC"></span>
            <span class="sw-meta">#0F172A · 14.5:1</span>
          </div>
          <div class="sw" style="background:#26221D;color:#E8DFD5;border-color:#443C33;">
            <span class="sw-title">Warm Sepia</span>
            <span class="sw-bar" style="background:#E0A86D"></span>
            <span class="sw-meta">#1A1714 · 13.6:1</span>
          </div>
        </div>
      </div>
    </div>
    <div class="kbd">Toggle: Alt + Shift + D</div>
  </div>
</body>
</html>"""


def build_screenshot_1_before_after(light_uri: str, dark_uri: str, icon_uri: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html {{ width: 1280px; height: 800px; overflow: hidden; margin: 0; padding: 0; }}
  body {{
    width: 1280px; height: 800px; overflow: hidden; margin: 0;
    font-family: {BASE_FONT};
    background: radial-gradient(circle at 80% 10%, rgba(124,156,255,0.18), transparent 45%),
                linear-gradient(155deg, #131620 0%, #0A0B10 100%);
    color: #F2F4FA;
    padding: 34px 44px 38px;
    display: flex; flex-direction: column; gap: 22px;
  }}
  header {{ display: flex; align-items: center; justify-content: space-between; }}
  .title-row {{ display: flex; align-items: center; gap: 16px; }}
  .title-row img {{ width: 46px; height: 46px; border-radius: 12px; box-shadow: 0 8px 20px rgba(0,0,0,0.45); }}
  h1 {{ font-size: 28px; font-weight: 800; letter-spacing: -0.02em; }}
  .sub {{ font-size: 14.5px; color: #A6B1CD; margin-top: 2px; }}
  .pill {{
    background: rgba(124,156,255,0.16); color: #C9D5FF;
    border: 1px solid rgba(124,156,255,0.34);
    padding: 8px 16px; border-radius: 999px; font-size: 13px; font-weight: 600;
  }}
  .stage {{
    position: relative; flex: 1; border-radius: 18px; overflow: hidden;
    border: 1px solid rgba(255,255,255,0.14);
    box-shadow: 0 28px 70px rgba(0,0,0,0.65);
    background: #121214;
  }}
  .layer {{
    position: absolute; inset: 0; width: 100%; height: 100%;
    object-fit: cover; object-position: top center;
  }}
  .layer-light {{
    clip-path: inset(0 50% 0 0);
  }}
  .layer-dark {{
    clip-path: inset(0 0 0 50%);
  }}
  .divider {{
    position: absolute; top: 0; bottom: 0; left: 50%; width: 3px;
    transform: translateX(-50%);
    background: linear-gradient(180deg, #9DB3FF, #64D2FF);
    box-shadow: 0 0 18px rgba(124,156,255,0.85);
  }}
  .tag {{
    position: absolute; bottom: 20px;
    padding: 9px 18px; border-radius: 999px;
    font-size: 14px; font-weight: 700; letter-spacing: 0.01em;
    box-shadow: 0 10px 26px rgba(0,0,0,0.45);
  }}
  .tag-light {{ left: 22px; background: rgba(255,255,255,0.92); color: #111827; border: 1px solid rgba(0,0,0,0.12); }}
  .tag-dark {{ right: 22px; background: rgba(18,20,28,0.92); color: #F0F3FA; border: 1px solid rgba(124,156,255,0.42); }}
  .center-badge {{
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    width: 48px; height: 48px; border-radius: 50%;
    background: #1B2030; border: 2px solid #8DA6FF;
    display: flex; align-items: center; justify-content: center;
    font-size: 18px; font-weight: 800; color: #FFFFFF;
    box-shadow: 0 10px 28px rgba(0,0,0,0.55);
  }}
</style>
</head>
<body>
  <header>
    <div class="title-row">
      <img src="{icon_uri}" alt="NoirFlow">
      <div>
        <h1>Zero-Flash Adaptive Dark Mode</h1>
        <div class="sub">Real-time semantic rendering preserves images, icons, and crisp WCAG AA readability.</div>
      </div>
    </div>
    <div class="pill">Smart Dynamic Engine</div>
  </header>
  <div class="stage">
    <img class="layer layer-light" src="{light_uri}" alt="Light mode">
    <img class="layer layer-dark" src="{dark_uri}" alt="NoirFlow dark mode">
    <div class="divider"></div>
    <div class="center-badge">⇄</div>
    <div class="tag tag-light">Before · Light Page</div>
    <div class="tag tag-dark">After · NoirFlow Dark</div>
  </div>
</body>
</html>"""


def build_screenshot_2_themes(icon_uri: str) -> str:
    themes = [
        ("Noir Charcoal", "Default balanced dark", "#121214", "#1C1C1F", "#26262B", "#EAEAEF", "#A7A7B3", "#34343C", "#7C9CFF", "#101218", "15.6:1 AA"),
        ("Pure Black (OLED)", "Deep contrast for OLED", "#000000", "#121212", "#1D1D20", "#F2F2F7", "#A8A8B3", "#2E2E33", "#64D2FF", "#06131A", "18.8:1 AA"),
        ("Midnight Dim", "Cool slate night palette", "#0F172A", "#1E293B", "#273549", "#E2E8F0", "#9FB0C7", "#384A63", "#7DD3FC", "#081726", "14.5:1 AA"),
        ("Warm Sepia", "Easy on tired eyes", "#1A1714", "#26221D", "#312C25", "#E8DFD5", "#B7AA9C", "#443C33", "#E0A86D", "#1E140B", "13.6:1 AA"),
    ]
    cards_html = []
    for name, desc, bg, surf, elev, text, muted, border, accent, btn_fg, ratio in themes:
        cards_html.append(f"""
        <div class="theme-card" style="background:{bg};border-color:{border};">
          <div class="tc-top">
            <div>
              <div class="tc-name" style="color:{text};">{name}</div>
              <div class="tc-desc" style="color:{muted};">{desc}</div>
            </div>
            <span class="tc-ratio" style="background:{elev};color:{accent};border-color:{border};">{ratio}</span>
          </div>
          <div class="tc-surface" style="background:{surf};border-color:{border};">
            <div class="tc-h" style="color:{text};">Readable typography on every site</div>
            <div class="tc-p" style="color:{muted};">Surface elevation, muted captions, and preserved link hues keep articles effortless to scan at night.</div>
            <div class="tc-actions">
              <span class="tc-link" style="color:{accent};">Read documentation →</span>
              <span class="tc-btn" style="background:{accent};color:{btn_fg};">Apply Theme</span>
            </div>
          </div>
          <div class="swatches-line">
            <span style="background:{bg};border:1px solid {border}"></span>
            <span style="background:{surf};border:1px solid {border}"></span>
            <span style="background:{elev};border:1px solid {border}"></span>
            <span style="background:{text}"></span>
            <span style="background:{accent}"></span>
            <code style="color:{muted};">{bg} · {accent}</code>
          </div>
        </div>""")
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html {{ width: 1280px; height: 800px; overflow: hidden; margin: 0; padding: 0; }}
  body {{
    width: 1280px; height: 800px; overflow: hidden; margin: 0;
    font-family: {BASE_FONT};
    background: radial-gradient(circle at 15% 15%, rgba(124,156,255,0.16), transparent 44%),
                linear-gradient(155deg, #12151F 0%, #090A0F 100%);
    color: #F4F5FA;
    padding: 36px 46px 40px;
    display: flex; flex-direction: column; gap: 26px;
  }}
  header {{ display: flex; align-items: center; justify-content: space-between; }}
  .title-row {{ display: flex; align-items: center; gap: 16px; }}
  .title-row img {{ width: 46px; height: 46px; border-radius: 12px; }}
  h1 {{ font-size: 29px; font-weight: 800; letter-spacing: -0.02em; }}
  .sub {{ font-size: 15px; color: #A6B1CD; margin-top: 2px; }}
  .pill {{
    background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14);
    padding: 8px 16px; border-radius: 999px; font-size: 13px; font-weight: 600; color: #E2E8F0;
  }}
  .grid {{
    flex: 1; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr;
    gap: 22px;
  }}
  .theme-card {{
    border: 1px solid; border-radius: 20px; padding: 24px 26px;
    display: flex; flex-direction: column; justify-content: space-between; gap: 16px;
    box-shadow: 0 20px 46px rgba(0,0,0,0.48);
  }}
  .tc-top {{ display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }}
  .tc-name {{ font-size: 21px; font-weight: 800; letter-spacing: -0.015em; }}
  .tc-desc {{ font-size: 13.5px; margin-top: 3px; }}
  .tc-ratio {{
    font-size: 12px; font-weight: 700; padding: 5px 11px; border-radius: 999px;
    border: 1px solid; white-space: nowrap;
  }}
  .tc-surface {{
    border: 1px solid; border-radius: 14px; padding: 18px 20px;
    display: flex; flex-direction: column; gap: 9px;
  }}
  .tc-h {{ font-size: 16.5px; font-weight: 700; }}
  .tc-p {{ font-size: 13.5px; line-height: 1.5; }}
  .tc-actions {{ display: flex; align-items: center; justify-content: space-between; margin-top: 6px; }}
  .tc-link {{ font-size: 13px; font-weight: 600; }}
  .tc-btn {{ font-size: 12.5px; font-weight: 700; padding: 7px 14px; border-radius: 8px; }}
  .swatches-line {{ display: flex; align-items: center; gap: 8px; }}
  .swatches-line span {{ width: 18px; height: 18px; border-radius: 50%; display: inline-block; }}
  .swatches-line code {{ margin-left: auto; font-size: 12px; font-family: ui-monospace, SFMono-Regular, monospace; }}
</style>
</head>
<body>
  <header>
    <div class="title-row">
      <img src="{icon_uri}" alt="NoirFlow">
      <div>
        <h1>Four Built-In Themes + Custom Editor</h1>
        <div class="sub">Every palette meets WCAG AA contrast standards out of the box — or craft your own.</div>
      </div>
    </div>
    <div class="pill">+ Live Contrast Checker</div>
  </header>
  <div class="grid">{''.join(cards_html)}</div>
</body>
</html>"""


def render_popup_card(icon_uri: str, rtl: bool = False) -> str:
    if rtl:
        return f"""
        <div class="popover" dir="rtl" lang="ar">
          <div class="pop-header">
            <div class="brand-group">
              <img src="{icon_uri}" width="32" height="32" alt="NoirFlow">
              <div>
                <div class="site-host">wikipedia.org</div>
                <div class="status-pill"><span class="dot"></span><span>مفعّل</span></div>
              </div>
            </div>
            <div class="switch on"><span></span></div>
          </div>
          <div class="ctrl">
            <div class="lbl">سلوك الموقع</div>
            <div class="seg"><span>تلقائي</span><span class="active">تشغيل</span><span>إيقاف</span></div>
          </div>
          <div class="ctrl">
            <div class="lbl-row"><span class="lbl">السمة</span><span class="muted">فحمي داكن</span></div>
            <div class="sw-row">
              <span class="sw active" style="background:#121214"><i style="background:#7C9CFF"></i></span>
              <span class="sw" style="background:#000000"><i style="background:#64D2FF"></i></span>
              <span class="sw" style="background:#0F172A"><i style="background:#7DD3FC"></i></span>
              <span class="sw" style="background:#1A1714"><i style="background:#E0A86D"></i></span>
              <span class="sw" style="background:#14161B"><i style="background:#88C0D0"></i></span>
            </div>
          </div>
          <div class="ctrl">
            <div class="lbl">محرك المعالجة</div>
            <div class="seg two"><span class="active">ديناميكي ذكي</span><span>فلتر آمن</span></div>
          </div>
          <div class="sliders">
            <div class="sl-row"><div><span>تعتيم الصور</span><b>92%</b></div><div class="track"><i style="width:84%"></i></div></div>
            <div class="sl-row"><div><span>التباين</span><b>105%</b></div><div class="track"><i style="width:50%"></i></div></div>
            <div class="sl-row"><div><span>السطوع</span><b>100%</b></div><div class="track"><i style="width:50%"></i></div></div>
          </div>
          <div class="footer">
            <span class="btn ghost">إعادة التعيين</span>
            <span class="btn pill">EN</span>
            <span class="btn primary">الإعدادات</span>
          </div>
        </div>"""
    return f"""
    <div class="popover" dir="ltr" lang="en">
      <div class="pop-header">
        <div class="brand-group">
          <img src="{icon_uri}" width="32" height="32" alt="NoirFlow">
          <div>
            <div class="site-host">docs.example.com</div>
            <div class="status-pill"><span class="dot"></span><span>Active</span></div>
          </div>
        </div>
        <div class="switch on"><span></span></div>
      </div>
      <div class="ctrl">
        <div class="lbl">Site Behavior</div>
        <div class="seg"><span>Auto</span><span class="active">On</span><span>Off</span></div>
      </div>
      <div class="ctrl">
        <div class="lbl-row"><span class="lbl">Theme</span><span class="muted">Noir Charcoal</span></div>
        <div class="sw-row">
          <span class="sw active" style="background:#121214"><i style="background:#7C9CFF"></i></span>
          <span class="sw" style="background:#000000"><i style="background:#64D2FF"></i></span>
          <span class="sw" style="background:#0F172A"><i style="background:#7DD3FC"></i></span>
          <span class="sw" style="background:#1A1714"><i style="background:#E0A86D"></i></span>
          <span class="sw" style="background:#14161B"><i style="background:#88C0D0"></i></span>
        </div>
      </div>
      <div class="ctrl">
        <div class="lbl">Rendering Engine</div>
        <div class="seg two"><span class="active">Smart Dynamic</span><span>Safe Filter</span></div>
      </div>
      <div class="sliders">
        <div class="sl-row"><div><span>Image Dimming</span><b>92%</b></div><div class="track"><i style="width:84%"></i></div></div>
        <div class="sl-row"><div><span>Contrast</span><b>105%</b></div><div class="track"><i style="width:50%"></i></div></div>
        <div class="sl-row"><div><span>Brightness</span><b>100%</b></div><div class="track"><i style="width:50%"></i></div></div>
      </div>
      <div class="footer">
        <span class="btn ghost">Reset This Site</span>
        <span class="btn pill">AR</span>
        <span class="btn primary">Settings</span>
      </div>
    </div>"""


POPUP_CARD_CSS = """
  .popover {
    width: 390px; background: #1B1D24; border: 1px solid rgba(255,255,255,0.13);
    border-radius: 22px; padding: 22px; color: #F2F3F8;
    box-shadow: 0 32px 80px rgba(0,0,0,0.68), 0 0 0 1px rgba(255,255,255,0.04);
    display: flex; flex-direction: column; gap: 15px;
  }
  .pop-header { display: flex; align-items: center; justify-content: space-between; }
  .brand-group { display: flex; align-items: center; gap: 12px; }
  .brand-group img { border-radius: 9px; }
  .site-host { font-size: 16px; font-weight: 700; }
  .status-pill { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: #6CE9A6; margin-top: 2px; }
  .status-pill .dot { width: 7px; height: 7px; border-radius: 50%; background: #32D583; }
  .switch {
    width: 48px; height: 28px; border-radius: 999px; background: #3C3F4D; padding: 3px;
    display: flex; align-items: center;
  }
  .switch.on { background: #5E7BFF; justify-content: flex-end; }
  .switch span { width: 22px; height: 22px; border-radius: 50%; background: #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.25); }
  .ctrl { display: flex; flex-direction: column; gap: 7px; }
  .lbl-row { display: flex; justify-content: space-between; align-items: center; }
  .lbl { font-size: 12px; font-weight: 600; color: #A8B0C6; }
  .muted { font-size: 12px; color: #D4DBF0; font-weight: 600; }
  .seg {
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px;
    background: #12141A; padding: 4px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.06);
  }
  .seg.two { grid-template-columns: 1fr 1fr; }
  .seg span {
    text-align: center; font-size: 12.5px; font-weight: 600; color: #A6AEBF;
    padding: 7px 6px; border-radius: 8px;
  }
  .seg span.active { background: #2B3040; color: #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.35); }
  .sw-row { display: flex; gap: 10px; }
  .sw {
    width: 56px; height: 34px; border-radius: 9px; border: 2px solid rgba(255,255,255,0.12);
    display: flex; align-items: flex-end; justify-content: flex-end; padding: 5px;
  }
  .sw.active { border-color: #7C9CFF; box-shadow: 0 0 0 2px rgba(124,156,255,0.28); }
  .sw i { width: 9px; height: 9px; border-radius: 50%; display: block; }
  .sliders {
    background: #14161D; border: 1px solid rgba(255,255,255,0.07);
    border-radius: 14px; padding: 13px 14px; display: flex; flex-direction: column; gap: 11px;
  }
  .sl-row div:first-child { display: flex; justify-content: space-between; font-size: 12.5px; color: #CFD5E6; margin-bottom: 5px; }
  .track { height: 5px; background: #2C3140; border-radius: 3px; overflow: hidden; }
  .track i { display: block; height: 100%; background: linear-gradient(90deg, #6E8BFF, #64D2FF); border-radius: 3px; }
  .footer { display: flex; gap: 8px; align-items: center; padding-top: 2px; }
  .btn { font-size: 12px; font-weight: 700; padding: 8px 12px; border-radius: 9px; text-align: center; }
  .btn.ghost { flex: 1; background: rgba(255,255,255,0.06); color: #CED5E6; }
  .btn.pill { background: rgba(255,255,255,0.09); color: #FFFFFF; padding: 8px 11px; }
  .btn.primary { background: #6B86FF; color: #FFFFFF; padding: 8px 16px; }
"""


def build_screenshot_3_popup_controls(icon_uri: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html {{ width: 1280px; height: 800px; overflow: hidden; margin: 0; padding: 0; }}
  body {{
    width: 1280px; height: 800px; overflow: hidden; margin: 0;
    font-family: {BASE_FONT};
    background: radial-gradient(circle at 75% 50%, rgba(124,156,255,0.22), transparent 46%),
                linear-gradient(145deg, #141722 0%, #090B10 100%);
    color: #F4F5FA;
    padding: 64px 76px;
    display: flex; align-items: center; justify-content: space-between; gap: 60px;
  }}
  .left {{ flex: 1; display: flex; flex-direction: column; gap: 22px; max-width: 590px; }}
  .eyebrow {{
    display: inline-flex; align-items: center; gap: 8px; align-self: flex-start;
    font-size: 13px; font-weight: 700; color: #A9BCFF;
    background: rgba(124,156,255,0.14); border: 1px solid rgba(124,156,255,0.32);
    padding: 7px 14px; border-radius: 999px;
  }}
  h1 {{ font-size: 46px; font-weight: 800; line-height: 1.1; letter-spacing: -0.03em; }}
  .lead {{ font-size: 18px; line-height: 1.55; color: #AAB5D0; }}
  .features {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 8px; }}
  .feat {{
    background: rgba(255,255,255,0.045); border: 1px solid rgba(255,255,255,0.09);
    border-radius: 16px; padding: 16px 18px;
  }}
  .feat h3 {{ font-size: 15.5px; font-weight: 700; color: #F2F4FA; margin-bottom: 5px; }}
  .feat p {{ font-size: 13px; color: #A1ACC7; line-height: 1.45; }}
  .shortcut {{
    display: flex; align-items: center; gap: 12px; margin-top: 8px;
    font-size: 15px; color: #C6CFE6; font-weight: 600;
  }}
  kbd {{
    background: #1E2230; border: 1px solid rgba(255,255,255,0.18);
    padding: 6px 13px; border-radius: 8px; font-family: ui-monospace, SFMono-Regular, monospace;
    font-size: 14px; color: #FFFFFF; box-shadow: 0 3px 0 rgba(0,0,0,0.45);
  }}
  {POPUP_CARD_CSS}
</style>
</head>
<body>
  <div class="left">
    <div class="eyebrow">Per-Site Precision Controls</div>
    <h1>Tailor every website in one click.</h1>
    <p class="lead">Keep sites that already look great in native dark mode, fine-tune dimming and contrast per domain, or switch rendering engines live.</p>
    <div class="features">
      <div class="feat">
        <h3>Dual Rendering Engine</h3>
        <p>Smart Dynamic CSS engine plus GPU-friendly Safe Filter fallback.</p>
      </div>
      <div class="feat">
        <h3>Native Dark Detection</h3>
        <p>Automatically steps aside on sites that already ship a dark theme.</p>
      </div>
      <div class="feat">
        <h3>Media &amp; Logo Rescue</h3>
        <p>Protects photos &amp; videos while brightening dark transparent logos.</p>
      </div>
      <div class="feat">
        <h3>Smart Scheduling</h3>
        <p>Follow system theme or run automatically during night hours.</p>
      </div>
    </div>
    <div class="shortcut"><span>Instant toggle shortcut:</span> <kbd>Alt + Shift + D</kbd></div>
  </div>
  {render_popup_card(icon_uri, rtl=False)}
</body>
</html>"""


def build_screenshot_4_arabic_rtl(icon_uri: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html {{ width: 1280px; height: 800px; overflow: hidden; margin: 0; padding: 0; }}
  body {{
    width: 1280px; height: 800px; overflow: hidden; margin: 0;
    font-family: {BASE_FONT};
    background: radial-gradient(circle at 20% 50%, rgba(100,210,255,0.16), transparent 44%),
                radial-gradient(circle at 80% 35%, rgba(124,156,255,0.20), transparent 44%),
                linear-gradient(150deg, #131621 0%, #090A0F 100%);
    color: #F4F5FA;
    padding: 46px 64px 44px;
    display: flex; flex-direction: column; justify-content: space-between; gap: 22px;
  }}
  header {{ text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; }}
  .ar-title {{ font-size: 36px; font-weight: 800; letter-spacing: -0.01em; }}
  .en-sub {{ font-size: 18px; color: #AAB6D3; font-weight: 500; }}
  .pair {{
    display: flex; align-items: center; justify-content: center; gap: 56px;
  }}
  .col {{ display: flex; flex-direction: column; align-items: center; gap: 14px; }}
  .cap {{
    font-size: 14px; font-weight: 700; color: #DCE4FA;
    background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14);
    padding: 6px 16px; border-radius: 999px;
  }}
  .footer-pills {{ display: flex; justify-content: center; gap: 14px; }}
  .fp {{
    font-size: 13.5px; font-weight: 600; color: #C2CEE8;
    background: rgba(255,255,255,0.055); border: 1px solid rgba(255,255,255,0.10);
    padding: 8px 16px; border-radius: 999px;
  }}
  {POPUP_CARD_CSS}
  .popover {{ padding: 20px; gap: 13px; }}
</style>
</head>
<body>
  <header>
    <div class="ar-title" dir="rtl" lang="ar">دعم كامل للعربية (RTL) والإنجليزية (LTR)</div>
    <div class="en-sub">100% locally bundled translations · Switch languages live with zero network requests</div>
  </header>
  <div class="pair">
    <div class="col">
      <div class="cap" dir="rtl">العربية — RTL</div>
      {render_popup_card(icon_uri, rtl=True)}
    </div>
    <div class="col">
      <div class="cap">English — LTR</div>
      {render_popup_card(icon_uri, rtl=False)}
    </div>
  </div>
  <div class="footer-pills">
    <span class="fp">Zero Analytics &amp; Ads</span>
    <span class="fp">Open Source · MIT License</span>
    <span class="fp">JSON Backup &amp; Restore</span>
    <span class="fp">Edge · Firefox · Chromium</span>
  </div>
</body>
</html>"""


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    swiftc = find_swiftc()

    # 1. Exact store logos
    src_512 = ICONS_DIR / "icon-512.png"
    src_128 = ICONS_DIR / "icon-128.png"
    edge_logo = OUT_DIR / "edge-logo-300x300.png"
    amo_icon = OUT_DIR / "amo-icon-128x128.png"

    shutil.copy2(src_512, edge_logo)
    subprocess.run(["sips", "-z", "300", "300", str(edge_logo)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    shutil.copy2(src_128, amo_icon)

    icon_uri = file_data_uri(src_512, "image/png")

    with tempfile.TemporaryDirectory(prefix="noirflow-store-assets-") as td:
        work_dir = pathlib.Path(td)

        if swiftc:
            print(f"Using native macOS WKWebView renderer ({swiftc})")
            renderer = ("wkwebview", compile_wkshot(swiftc, work_dir))
        else:
            browser = find_browser()
            print(f"Using headless browser: {browser}")
            renderer = ("chromium", browser)

        # 2. Promotional tiles
        render_html_to_png(renderer, build_promo_small(icon_uri), OUT_DIR / "promo-small-440x280.png", 440, 280, tmp_dir=work_dir)
        render_html_to_png(renderer, build_promo_large(icon_uri), OUT_DIR / "promo-large-1400x560.png", 1400, 560, tmp_dir=work_dir)

        # 3. Real rendered test-bench before/after captures for Screenshot 1
        light_png = work_dir / "bench-light.png"
        dark_png = work_dir / "bench-dark.png"
        capture_test_bench(renderer, light_png, dark=False, work_dir=work_dir)
        capture_test_bench(renderer, dark_png, dark=True, work_dir=work_dir)
        light_uri = file_data_uri(light_png, "image/png")
        dark_uri = file_data_uri(dark_png, "image/png")

        render_html_to_png(renderer, build_screenshot_1_before_after(light_uri, dark_uri, icon_uri), OUT_DIR / "screenshot-1-before-after-1280x800.png", 1280, 800, tmp_dir=work_dir)
        render_html_to_png(renderer, build_screenshot_2_themes(icon_uri), OUT_DIR / "screenshot-2-themes-1280x800.png", 1280, 800, tmp_dir=work_dir)
        render_html_to_png(renderer, build_screenshot_3_popup_controls(icon_uri), OUT_DIR / "screenshot-3-popup-controls-1280x800.png", 1280, 800, tmp_dir=work_dir)
        render_html_to_png(renderer, build_screenshot_4_arabic_rtl(icon_uri), OUT_DIR / "screenshot-4-arabic-rtl-1280x800.png", 1280, 800, tmp_dir=work_dir)

    expected = {
        "edge-logo-300x300.png": (300, 300),
        "amo-icon-128x128.png": (128, 128),
        "promo-small-440x280.png": (440, 280),
        "promo-large-1400x560.png": (1400, 560),
        "screenshot-1-before-after-1280x800.png": (1280, 800),
        "screenshot-2-themes-1280x800.png": (1280, 800),
        "screenshot-3-popup-controls-1280x800.png": (1280, 800),
        "screenshot-4-arabic-rtl-1280x800.png": (1280, 800),
    }

    print("\n=== Store Asset Verification ===")
    for name, (ew, eh) in expected.items():
        path = OUT_DIR / name
        if not path.exists():
            print(f"  FAIL  Missing {name}", file=sys.stderr)
            sys.exit(1)
        ok, aw, ah = read_png_info(path)
        kb = path.stat().st_size / 1024
        if not ok or (aw, ah) != (ew, eh):
            print(f"  FAIL  {name}: got {aw}x{ah} png={ok}, expected {ew}x{eh}", file=sys.stderr)
            sys.exit(1)
        print(f"  PASS  {name}: {aw}x{ah} PNG ({kb:.1f} KB)")

    print("\nAll store assets generated and verified successfully.")


if __name__ == "__main__":
    main()
