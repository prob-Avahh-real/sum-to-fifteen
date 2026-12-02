#!/usr/bin/env python3
"""Generate the Android launcher icon and splash screens.

Usage: /opt/miniconda3/bin/python3 scripts/make-assets.py
Requires Pillow. Assets are written into android/app/src/main/res/.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android" / "app" / "src" / "main" / "res"

PAPER = (233, 235, 226, 255)
INK = (32, 40, 35, 255)
YOU = (176, 68, 44, 255)
GRID = (32, 40, 35, 36)

GEORGIA_BOLD = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
SONGTI = "/System/Library/Fonts/Supplemental/Songti.ttc"


def font(path, size, index=0):
    return ImageFont.truetype(path, size, index=index)


def centered_text(draw, text, fnt, cx, cy, fill):
    box = draw.textbbox((0, 0), text, font=fnt)
    w = box[2] - box[0]
    h = box[3] - box[1]
    draw.text((cx - w / 2 - box[0], cy - h / 2 - box[1]), text, font=fnt, fill=fill)


def grid(draw, size, inset, alpha=GRID, line=None):
    line = line or max(1, int(size * 0.012))
    x0, y0 = inset, inset
    x1, y1 = size - inset, size - inset
    step = (x1 - x0) / 3
    for i in range(4):
        draw.line([(x0 + i * step, y0), (x0 + i * step, y1)], fill=alpha, width=line)
        draw.line([(x0, y0 + i * step), (x1, y0 + i * step)], fill=alpha, width=line)


def icon_square(size):
    im = Image.new("RGBA", (size, size), PAPER)
    d = ImageDraw.Draw(im)
    grid(d, size, int(size * 0.16))
    fnt = font(GEORGIA_BOLD, int(size * 0.46))
    centered_text(d, "15", fnt, size / 2, size * 0.46, INK)
    d.rounded_rectangle(
        [int(size * 0.32), int(size * 0.73), int(size * 0.68), int(size * 0.745)],
        radius=int(size * 0.008),
        fill=YOU,
    )
    return im


def icon_round(size):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([0, 0, size - 1, size - 1], fill=PAPER)
    inner = size * 0.86
    off = (size - inner) / 2
    grid(d, int(inner), int(inner * 0.16))
    fnt = font(GEORGIA_BOLD, int(inner * 0.46))
    centered_text(d, "15", fnt, size / 2, size * 0.46, INK)
    d.rounded_rectangle(
        [int(size * 0.33), int(size * 0.73), int(size * 0.67), int(size * 0.745)],
        radius=int(size * 0.008),
        fill=YOU,
    )
    return im


def foreground(size):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    fnt = font(GEORGIA_BOLD, int(size * 0.40))
    centered_text(d, "15", fnt, size / 2, size * 0.46, INK)
    d.rounded_rectangle(
        [int(size * 0.35), int(size * 0.68), int(size * 0.65), int(size * 0.695)],
        radius=int(size * 0.006),
        fill=YOU,
    )
    return im


def splash(w, h):
    im = Image.new("RGB", (w, h), PAPER[:3])
    d = ImageDraw.Draw(im)
    side = min(w, h)
    # A quiet magic-square grid behind the mark.
    inset = int(side * 0.26)
    x0 = (w - side) / 2 + inset
    y0 = (h - side) / 2 + inset
    x1 = x0 + side - 2 * inset
    y1 = y0 + side - 2 * inset
    step = (x1 - x0) / 3
    line = max(1, int(side * 0.002))
    for i in range(4):
        d.line([(x0 + i * step, y0), (x0 + i * step, y1)], fill=(32, 40, 35, 18), width=line)
        d.line([(x0, y0 + i * step), (x1, y0 + i * step)], fill=(32, 40, 35, 18), width=line)

    title = "抢15"
    try:
        fnt = font(SONGTI, int(side * 0.15), index=1)
    except OSError:
        fnt = font(GEORGIA_BOLD, int(side * 0.15))
    box = d.textbbox((0, 0), title, font=fnt)
    tw = box[2] - box[0]
    th = box[3] - box[1]
    cx, cy = w / 2, h / 2 - side * 0.01
    # Mask the grid line behind the title so it does not read as a strike-through.
    d.rounded_rectangle(
        [
            int(cx - tw / 2 - side * 0.045),
            int(cy - th / 2 - side * 0.02),
            int(cx + tw / 2 + side * 0.045),
            int(cy + th / 2 + side * 0.02),
        ],
        radius=int(side * 0.02),
        fill=PAPER[:3],
    )
    d.text((cx - tw / 2 - box[0], cy - th / 2 - box[1]), title, font=fnt, fill=INK)

    line_w = int(side * 0.20)
    line_y = int(cy + th / 2 + side * 0.035)
    d.rounded_rectangle(
        [int(cx - line_w / 2), line_y, int(cx + line_w / 2), line_y + int(side * 0.008)],
        radius=int(side * 0.004),
        fill=YOU,
    )
    return im


def main():
    icon_targets = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    fg_targets = {
        "mipmap-mdpi": 108,
        "mipmap-hdpi": 162,
        "mipmap-xhdpi": 216,
        "mipmap-xxhdpi": 324,
        "mipmap-xxxhdpi": 432,
    }
    for folder, size in icon_targets.items():
        icon_square(size).save(RES / folder / "ic_launcher.png")
        icon_round(size).save(RES / folder / "ic_launcher_round.png")
    for folder, size in fg_targets.items():
        foreground(size).save(RES / folder / "ic_launcher_foreground.png")

    splashes = {
        "drawable/splash.png": (480, 320),
        "drawable-port-mdpi/splash.png": (320, 480),
        "drawable-port-hdpi/splash.png": (480, 800),
        "drawable-port-xhdpi/splash.png": (720, 1280),
        "drawable-port-xxhdpi/splash.png": (960, 1600),
        "drawable-port-xxxhdpi/splash.png": (1280, 1920),
        "drawable-land-mdpi/splash.png": (480, 320),
        "drawable-land-hdpi/splash.png": (800, 480),
        "drawable-land-xhdpi/splash.png": (1280, 720),
        "drawable-land-xxhdpi/splash.png": (1600, 960),
        "drawable-land-xxxhdpi/splash.png": (1920, 1280),
    }
    for rel, (w, h) in splashes.items():
        splash(w, h).save(RES / rel)

    print("✅ Android icons + splash assets written")


if __name__ == "__main__":
    main()
