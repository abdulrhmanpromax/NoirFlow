#!/usr/bin/env python3
"""
Programmatic high-resolution icon generator for NoirFlow.
Pure Python standard library (zero external dependencies: zlib + struct).
Generates crisp anti-aliased app, extension, and toolbar icons in all required sizes.
"""

import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS_DIR = os.path.join(ROOT, "extension", "icons")
os.makedirs(ICONS_DIR, exist_ok=True)


def write_png(path: str, width: int, height: int, rgba_bytes: bytes) -> None:
    def chunk(chunk_type: bytes, data: bytes) -> bytes:
        c = chunk_type + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)

    raw_rows = bytearray()
    stride = width * 4
    for y in range(height):
        raw_rows.append(0)  # filter type 0 (None)
        raw_rows.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), level=9)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def clamp(v: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if v < lo else hi if v > hi else v


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def rounded_rect_sdf(px: float, py: float, half_w: float, half_h: float, radius: float) -> float:
    qx = abs(px) - half_w + radius
    qy = abs(py) - half_h + radius
    outside = math.hypot(max(qx, 0.0), max(qy, 0.0))
    inside = min(max(qx, qy), 0.0)
    return outside + inside - radius


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def render_app_icon(size: int) -> bytes:
    """Renders the signature NoirFlow dark rounded-squircle icon with luminous crescent & star."""
    buf = bytearray(size * size * 4)
    # 2x2 supersampling for crisp edges
    aa = max(1, 2 if size >= 32 else 3)
    inv_aa2 = 1.0 / (aa * aa)

    # Crescent geometry (normalized -1..1 space)
    moon_r = 0.44
    moon_cx, moon_cy = -0.04, 0.02
    cut_r = 0.36
    cut_cx, cut_cy = 0.14, -0.11

    # Four-point star sparkle geometry
    star_cx, star_cy = 0.34, -0.31
    star_r = 0.14

    for y in range(size):
        for x in range(size):
            r_acc = g_acc = b_acc = a_acc = 0.0
            for sy in range(aa):
                for sx in range(aa):
                    u = ((x + (sx + 0.5) / aa) / size) * 2.0 - 1.0
                    v = ((y + (sy + 0.5) / aa) / size) * 2.0 - 1.0

                    # macOS-style squircle-like rounded rect
                    d_box = rounded_rect_sdf(u, v, 0.90, 0.90, 0.40)
                    alpha_box = 1.0 - smoothstep(-0.025, 0.025, d_box)
                    if alpha_box <= 0.001:
                        continue

                    # Rich dark slate -> midnight charcoal diagonal gradient
                    gt = clamp((u * 0.45 + v * 0.55 + 1.0) * 0.5)
                    br = lerp(0.14, 0.055, gt)
                    bg = lerp(0.16, 0.06, gt)
                    bb = lerp(0.24, 0.095, gt)

                    # Subtle radial indigo/violet glow behind crescent
                    d_glow = math.hypot(u - (-0.02), v - 0.0)
                    glow = math.exp(-d_glow * d_glow * 3.8)
                    br += 0.14 * glow
                    bg += 0.12 * glow
                    bb += 0.34 * glow

                    # Crisp inner hairline border
                    border_band = math.exp(-((d_box + 0.028) / 0.022) ** 2)
                    highlight = clamp(0.5 - v * 0.6)
                    br += border_band * (0.14 + 0.14 * highlight)
                    bg += border_band * (0.15 + 0.15 * highlight)
                    bb += border_band * (0.22 + 0.20 * highlight)

                    # Crescent moon SDF (outer circle minus inner cutout)
                    d_outer = math.hypot(u - moon_cx, v - moon_cy) - moon_r
                    d_inner = math.hypot(u - cut_cx, v - cut_cy) - cut_r
                    d_moon = max(d_outer, -d_inner)
                    moon_mask = 1.0 - smoothstep(-0.022, 0.022, d_moon)

                    # Soft luminous halo around crescent
                    halo = math.exp(-max(d_moon, 0.0) * 9.0) * 0.22
                    br += 0.45 * halo
                    bg += 0.50 * halo
                    bb += 0.95 * halo

                    if moon_mask > 0.001:
                        # Smooth warm-silver to soft periwinkle moon gradient
                        mt = clamp((u - moon_cx + moon_r) / (2.0 * moon_r))
                        mv = clamp((v - moon_cy + moon_r) / (2.0 * moon_r))
                        mr = lerp(0.97, 0.72, mt * 0.65 + mv * 0.35)
                        mg = lerp(0.96, 0.76, mt * 0.55 + mv * 0.45)
                        mb = lerp(1.00, 0.98, mt * 0.30 + mv * 0.70)
                        br = lerp(br, mr, moon_mask)
                        bg = lerp(bg, mg, moon_mask)
                        bb = lerp(bb, mb, moon_mask)

                    # Four-point sparkle star (for sizes >= 32 where it stays crisp)
                    if size >= 24:
                        dx = abs(u - star_cx) / star_r
                        dy = abs(v - star_cy) / star_r
                        # Concave astroid-like sparkle
                        d_star = (dx ** 0.58 + dy ** 0.58) - 0.92
                        star_mask = 1.0 - smoothstep(-0.14, 0.14, d_star)
                        if star_mask > 0.001:
                            br = lerp(br, 0.99, star_mask)
                            bg = lerp(bg, 0.96, star_mask)
                            bb = lerp(bb, 0.84, star_mask)

                    r_acc += clamp(br) * alpha_box
                    g_acc += clamp(bg) * alpha_box
                    b_acc += clamp(bb) * alpha_box
                    a_acc += alpha_box

            a = a_acc * inv_aa2
            idx = (y * size + x) * 4
            if a > 0.0005:
                buf[idx] = int(clamp(r_acc / max(a_acc, 1e-6)) * 255 + 0.5)
                buf[idx + 1] = int(clamp(g_acc / max(a_acc, 1e-6)) * 255 + 0.5)
                buf[idx + 2] = int(clamp(b_acc / max(a_acc, 1e-6)) * 255 + 0.5)
                buf[idx + 3] = int(clamp(a) * 255 + 0.5)
            else:
                buf[idx] = buf[idx + 1] = buf[idx + 2] = buf[idx + 3] = 0
    return bytes(buf)


def render_toolbar_icon(size: int, rgb: tuple[int, int, int]) -> bytes:
    """Renders crisp transparent monochrome crescent+sparkle icon for Safari toolbar."""
    buf = bytearray(size * size * 4)
    aa = 3
    inv_aa2 = 1.0 / (aa * aa)
    moon_r = 0.72
    moon_cx, moon_cy = -0.05, 0.04
    cut_r = 0.58
    cut_cx, cut_cy = 0.25, -0.20

    for y in range(size):
        for x in range(size):
            a_acc = 0.0
            for sy in range(aa):
                for sx in range(aa):
                    u = ((x + (sx + 0.5) / aa) / size) * 2.0 - 1.0
                    v = ((y + (sy + 0.5) / aa) / size) * 2.0 - 1.0

                    d_outer = math.hypot(u - moon_cx, v - moon_cy) - moon_r
                    d_inner = math.hypot(u - cut_cx, v - cut_cy) - cut_r
                    d_moon = max(d_outer, -d_inner)
                    mask = 1.0 - smoothstep(-0.04, 0.04, d_moon)

                    dx = abs(u - 0.52) / 0.24
                    dy = abs(v + 0.48) / 0.24
                    d_star = (dx ** 0.58 + dy ** 0.58) - 0.90
                    star_mask = 1.0 - smoothstep(-0.18, 0.18, d_star)

                    a_acc += max(mask, star_mask)
            a = clamp(a_acc * inv_aa2)
            idx = (y * size + x) * 4
            buf[idx] = rgb[0]
            buf[idx + 1] = rgb[1]
            buf[idx + 2] = rgb[2]
            buf[idx + 3] = int(a * 255 + 0.5)
    return bytes(buf)


def write_svg_icon(path: str) -> None:
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#252A3D"/>
      <stop offset="100%" stop-color="#0E1019"/>
    </linearGradient>
    <radialGradient id="glow" cx="46%" cy="50%" r="48%">
      <stop offset="0%" stop-color="#6B78FF" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#0E1019" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="moon" x1="0.2" y1="0.1" x2="0.85" y2="0.9">
      <stop offset="0%" stop-color="#F7F5FF"/>
      <stop offset="100%" stop-color="#B8C2FA"/>
    </linearGradient>
    <mask id="crescentMask">
      <rect width="512" height="512" fill="black"/>
      <circle cx="246" cy="261" r="113" fill="white"/>
      <circle cx="292" cy="228" r="92" fill="black"/>
    </mask>
  </defs>
  <rect x="24" y="24" width="464" height="464" rx="108" fill="url(#bg)"/>
  <rect x="24" y="24" width="464" height="464" rx="108" fill="url(#glow)"/>
  <rect x="25.5" y="25.5" width="461" height="461" rx="106.5" fill="none" stroke="rgba(220,226,255,0.22)" stroke-width="3"/>
  <rect width="512" height="512" fill="url(#moon)" mask="url(#crescentMask)"/>
  <path d="M343 141 C345 162 355 172 376 174 C355 176 345 186 343 207 C341 186 331 176 310 174 C331 172 341 162 343 141 Z" fill="#FDF5D6"/>
</svg>
"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(svg)


def main() -> None:
    sizes = [16, 32, 48, 96, 128, 256, 512]
    for s in sizes:
        data = render_app_icon(s)
        out = os.path.join(ICONS_DIR, f"icon-{s}.png")
        write_png(out, s, s, data)
        print(f"Generated {out} ({s}x{s})")

    for s in [16, 32]:
        out_dark = os.path.join(ICONS_DIR, f"toolbar-dark-{s}.png")
        out_light = os.path.join(ICONS_DIR, f"toolbar-light-{s}.png")
        out_off = os.path.join(ICONS_DIR, f"toolbar-off-{s}.png")
        write_png(out_dark, s, s, render_toolbar_icon(s, (240, 240, 248)))
        write_png(out_light, s, s, render_toolbar_icon(s, (28, 28, 34)))
        write_png(out_off, s, s, render_toolbar_icon(s, (142, 142, 152)))
        print(f"Generated toolbar icons ({s}x{s})")

    svg_path = os.path.join(ICONS_DIR, "icon.svg")
    write_svg_icon(svg_path)
    print(f"Generated {svg_path}")


if __name__ == "__main__":
    main()
