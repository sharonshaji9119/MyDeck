"""Draws the MyDeck icons (coral square with the navy M) as PNG files.

No image library needed: a small shape filler with 4x4 supersampling and a PNG
writer. Run from the repository folder:

    python tools/make_icons.py            # web app icons
    python tools/make_icons.py android    # Android launcher, notification and splash images
"""

import struct
import sys
import zlib
from pathlib import Path

CORAL = (0xFF, 0x5A, 0x4E, 255)
NAVY = (0x14, 0x1B, 0x2D, 255)
WHITE = (255, 255, 255, 255)
CLEAR = (0, 0, 0, 0)
# The "M" from favicon.svg, on a 64x64 grid.
M = [(17, 46), (17, 19), (23, 19), (32, 32), (41, 19), (47, 19), (47, 46), (40, 46), (40, 31), (32, 42), (24, 31), (24, 46)]


def in_m(x, y):
    hit = False
    j = len(M) - 1
    for i in range(len(M)):
        xi, yi = M[i]
        xj, yj = M[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def in_shape(x, y, size, shape):
    """shape: 'square', 'rounded' (the app tile) or 'circle'; x, y inside a size x size box."""
    if shape == "square":
        return 0 <= x <= size and 0 <= y <= size
    if shape == "circle":
        r = size / 2
        return (x - r) ** 2 + (y - r) ** 2 <= r * r
    radius = size * 20 / 64
    cx = min(max(x, radius), size - radius)
    cy = min(max(y, radius), size - radius)
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius**2


def blend(under, over, amount):
    if amount <= 0:
        return under
    a_over = over[3] / 255 * amount
    a_under = under[3] / 255
    a = a_over + a_under * (1 - a_over)
    if a == 0:
        return CLEAR
    rgb = [(over[i] * a_over + under[i] * a_under * (1 - a_over)) / a for i in range(3)]
    return (*[round(c) for c in rgb], round(a * 255))


def draw(width, height, canvas, tile, box, shape="rounded", glyph=NAVY, glyph_scale=1.0):
    """A width x height image filled with `canvas`, with a `tile`-coloured shape (or none) in `box`
    = (left, top, size), and the M on it in `glyph` colour. glyph_scale below 1 makes the M smaller."""
    left, top, size = box
    s = 4
    unit = size / 64
    rows = []
    for py in range(height):
        row = bytearray([0])
        for px in range(width):
            if not (left - 1 <= px <= left + size and top - 1 <= py <= top + size):
                row += bytes(canvas)
                continue
            t = g = 0
            for sy in range(s):
                for sx in range(s):
                    x = px + (sx + 0.5) / s - left
                    y = py + (sy + 0.5) / s - top
                    if tile is None or in_shape(x, y, size, shape):
                        t += 1
                        if in_m(32 + (x / unit - 32) / glyph_scale, 32 + (y / unit - 32) / glyph_scale):
                            g += 1
            n = s * s
            pixel = canvas
            if tile is not None:
                pixel = blend(pixel, tile, t / n)
            pixel = blend(pixel, glyph, g / n)
            row += bytes(pixel)
        rows.append(bytes(row))
    return png(width, height, b"".join(rows))


def png(w, h, raw):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def icon(size, shape="rounded", glyph_scale=1.0):
    return draw(size, size, CLEAR, CORAL, (0, 0, size), shape, NAVY, glyph_scale)


def web(out):
    out.mkdir(parents=True, exist_ok=True)
    (out / "icon-192.png").write_bytes(icon(192))
    (out / "icon-512.png").write_bytes(icon(512))
    (out / "icon-maskable-512.png").write_bytes(icon(512, "square", 0.72))
    (out / "apple-touch-icon.png").write_bytes(icon(180, "square", 0.9))


def png_size(path):
    data = path.read_bytes()[16:24]
    return struct.unpack(">II", data)


def android(res):
    densities = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for name, k in densities.items():
        folder = res / f"mipmap-{name}"
        (folder / "ic_launcher.png").write_bytes(icon(round(48 * k)))
        (folder / "ic_launcher_round.png").write_bytes(icon(round(48 * k), "circle", 0.85))
        fg = round(108 * k)
        (folder / "ic_launcher_foreground.png").write_bytes(draw(fg, fg, CLEAR, None, (0, 0, fg), glyph=NAVY, glyph_scale=0.62))
        bell = res / f"drawable-{name}"
        bell.mkdir(exist_ok=True)
        n = round(24 * k)
        (bell / "ic_stat_mydeck.png").write_bytes(draw(n, n, CLEAR, None, (0, 0, n), glyph=WHITE, glyph_scale=1.35))
    # Splash screens: navy, with the app tile in the middle.
    for splash in res.glob("drawable*/splash.png"):
        w, h = png_size(splash)
        size = round(min(w, h) * 0.28)
        splash.write_bytes(draw(w, h, NAVY, CORAL, ((w - size) // 2, (h - size) // 2, size)))
    colors = res / "values" / "ic_launcher_background.xml"
    colors.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FF5A4E</color>\n</resources>\n',
        encoding="utf-8",
    )


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "android":
        android(Path("frontend/android/app/src/main/res"))
    else:
        web(Path("frontend/public/icons"))
    print("done")
