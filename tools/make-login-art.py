#!/usr/bin/env python3
"""Generate the Luna XP Custom login screen artwork (pure Python, no deps).

Writes:
  login-screen/background.png  1920x1080, an original layout in the spirit of
                               the XP "Welcome" screen: dark blue bands at top
                               and bottom, a pale highlight line, a blue body
                               with a soft glow, a faint centre divider and an
                               orange line above the bottom band.
  login-screen/logo.png        48x48 crescent-moon orb, the same design as
                               applets/luna-xp-menu@custom/assets/start-icon.svg

Both images are original work, released under CC0 1.0. No Microsoft artwork
is used or traced.

Usage: python3 tools/make-login-art.py
"""

import math
import os
import struct
import zlib

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
OUT_DIR = os.path.join(ROOT, "login-screen")


def write_png(path, width, height, rows, alpha):
    """rows: list of bytes objects, each width * (4 if alpha else 3) long."""
    raw = b"".join(b"\x00" + r for r in rows)

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    color_type = 6 if alpha else 2
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, color_type, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    t = 0.0 if t < 0 else 1.0 if t > 1 else t
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def clamp8(v):
    v = int(round(v))
    return 0 if v < 0 else 255 if v > 255 else v


# ---------------------------------------------------------------- background
def make_background(width=1920, height=1080):
    dark_top = hex_rgb("#0A3FB5")
    dark = hex_rgb("#00309C")
    dark_bottom = hex_rgb("#002A8A")
    body = hex_rgb("#5A7EDC")
    glow = hex_rgb("#93B3F6")
    pale = hex_rgb("#E6EEFF")
    orange = hex_rgb("#F7A64B")

    top_h = round(height * 0.085)
    bottom_y = height - round(height * 0.085)
    hl_h = max(2, round(height / 540))   # highlight line thickness
    or_h = max(3, round(height / 360))   # orange line thickness

    # Pre-computed horizontal profiles.
    hl_profile = [math.exp(-(((x - 0.33 * width) / (0.36 * width)) ** 2)) for x in range(width)]
    or_profile = [math.exp(-(((x - 0.40 * width) / (0.42 * width)) ** 2)) for x in range(width)]
    gx, gy = 0.20 * width, 0.30 * height
    g_r = 0.62 * width
    div_x = width // 2
    div_top, div_bot = int(height * 0.20), int(height * 0.80)

    rows = []
    for y in range(height):
        row = bytearray()
        if y < top_h:
            c = mix(dark_top, dark, y / max(1, top_h - 1))
            row = bytes([clamp8(c[0]), clamp8(c[1]), clamp8(c[2])]) * width
        elif y < top_h + hl_h:
            for x in range(width):
                c = mix(body, pale, hl_profile[x])
                row += bytes((clamp8(c[0]), clamp8(c[1]), clamp8(c[2])))
        elif y < bottom_y - or_h:
            dy2 = (y - gy) ** 2
            for x in range(width):
                d = math.sqrt((x - gx) ** 2 + dy2) / g_r
                t = max(0.0, 1.0 - d) ** 1.6
                c = mix(body, glow, t)
                if x == div_x and div_top <= y <= div_bot:
                    # faint divider, fading towards both ends
                    f = math.sin(math.pi * (y - div_top) / (div_bot - div_top))
                    c = mix(c, pale, 0.45 * f)
                elif abs(x - div_x) == 1 and div_top <= y <= div_bot:
                    f = math.sin(math.pi * (y - div_top) / (div_bot - div_top))
                    c = mix(c, pale, 0.12 * f)
                row += bytes((clamp8(c[0]), clamp8(c[1]), clamp8(c[2])))
        elif y < bottom_y:
            for x in range(width):
                c = mix(body, orange, 0.45 + 0.55 * or_profile[x])
                row += bytes((clamp8(c[0]), clamp8(c[1]), clamp8(c[2])))
        else:
            c = mix(dark, dark_bottom, (y - bottom_y) / max(1, height - bottom_y - 1))
            row = bytes([clamp8(c[0]), clamp8(c[1]), clamp8(c[2])]) * width
        rows.append(bytes(row))
    return width, height, rows


# ---------------------------------------------------------------------- logo
def make_logo(size=48, ss=4):
    """Rasterise the 32x32 start-icon design at `size` px with ss*ss samples."""
    scale = 32.0 / size

    orb_stops = [(0.0, hex_rgb("#8EDB7E")), (0.55, hex_rgb("#3E992C")), (1.0, hex_rgb("#1F5E16"))]
    stroke = hex_rgb("#174A11")
    moon_a, moon_b = hex_rgb("#FFF6C8"), hex_rgb("#F5C542")
    moon_edge = hex_rgb("#B8861B")
    star = hex_rgb("#FFF6C8")

    # Radial gradient in the circle's bounding box (1.5..30.5).
    bx0, bw = 1.5, 29.0
    gcx, gcy, gr = bx0 + 0.40 * bw, bx0 + 0.35 * bw, 0.70 * bw

    def orb_color(u, v):
        t = math.hypot(u - gcx, v - gcy) / gr
        for (o0, c0), (o1, c1) in zip(orb_stops, orb_stops[1:]):
            if t <= o1:
                return mix(c0, c1, (t - o0) / (o1 - o0))
        return orb_stops[-1][1]

    # Crescent = disk(big) minus disk(cut); see the SVG path in start-icon.svg.
    big_c, big_r = (16.99, 16.14), 9.0
    cut_c, cut_r = (22.0, 14.3), 7.245
    m_x0, m_y0, m_w, m_h = 7.99, 7.14, 16.5, 18.0

    def over(dst, src_rgb, a):
        r, g, b, da = dst
        oa = a + da * (1 - a)
        if oa <= 0:
            return (0.0, 0.0, 0.0, 0.0)
        return tuple((src_rgb[i] * a + (r, g, b)[i] * da * (1 - a)) / oa for i in range(3)) + (oa,)

    rows = []
    for py in range(size):
        row = bytearray()
        for px in range(size):
            acc = [0.0, 0.0, 0.0, 0.0]
            for sy in range(ss):
                for sx in range(ss):
                    u = (px + (sx + 0.5) / ss) * scale
                    v = (py + (sy + 0.5) / ss) * scale
                    pix = (0.0, 0.0, 0.0, 0.0)
                    d = math.hypot(u - 16, v - 16)
                    if d <= 15.0:
                        if d <= 14.0:
                            pix = over(pix, orb_color(u, v), 1.0)
                        else:
                            pix = over(pix, stroke, 1.0)
                        db = math.hypot(u - big_c[0], v - big_c[1])
                        dc = math.hypot(u - cut_c[0], v - cut_c[1])
                        if db <= big_r and dc > cut_r:
                            edge = min(big_r - db, dc - cut_r)
                            t = ((u - m_x0) / m_w + (v - m_y0) / m_h) / 2
                            col = mix(moon_a, moon_b, t)
                            if edge < 0.45:
                                col = mix(col, moon_edge, 0.8)
                            pix = over(pix, col, 1.0)
                        if math.hypot(u - 22.5, v - 10) <= 1.1 or math.hypot(u - 25, v - 14.5) <= 0.7:
                            pix = over(pix, star, 1.0)
                        e = ((u - 14.5) / 10) ** 2 + ((v - 9) / 6) ** 2
                        if e <= 1.0:
                            ga = 0.75 * (1 - (v - 3) / 12)
                            pix = over(pix, (255, 255, 255), max(0.0, min(1.0, ga)))
                    # premultiplied accumulation
                    acc[0] += pix[0] * pix[3]
                    acc[1] += pix[1] * pix[3]
                    acc[2] += pix[2] * pix[3]
                    acc[3] += pix[3]
            n = ss * ss
            a = acc[3] / n
            if a > 0:
                rgb = [acc[i] / acc[3] for i in range(3)]
            else:
                rgb = [0, 0, 0]
            row += bytes((clamp8(rgb[0]), clamp8(rgb[1]), clamp8(rgb[2]), clamp8(a * 255)))
        rows.append(bytes(row))
    return size, size, rows


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    w, h, rows = make_background()
    write_png(os.path.join(OUT_DIR, "background.png"), w, h, rows, alpha=False)
    w, h, rows = make_logo()
    write_png(os.path.join(OUT_DIR, "logo.png"), w, h, rows, alpha=True)
    print("wrote", os.path.join(OUT_DIR, "background.png"), "and logo.png")


if __name__ == "__main__":
    main()
