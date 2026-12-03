"""Ateendi+ · generate the A+ monogram icon set for Windows (and generic PNGs).

Outputs (overwrites the Ferdium beard icons):
  build-helpers/images/icon.ico              <- installer / Start Menu / desktop shortcut
  build-helpers/images/icon.png              <- master PNG
  build-helpers/images/icons/*.png           <- size set (linux / generic)
  src/assets/images/icons/256x256.png        <- window icon (renderer)
  src|build/assets/images/taskbar/win32/display.ico
  src|build/assets/images/tray/win32/*.ico   <- white glyph on transparent
  src|build/assets/images/logo.svg           <- vector logo
"""
import os
import glob
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

GRAD_A = (0x73, 0x67, 0xF0)   # Aurora Violet
GRAD_B = (0x9B, 0x8C, 0xF8)   # Soft Iris
RED = (0xF0, 0x43, 0x5A)
MASTER = 1024
RADIUS = 228                  # 0.223 * 1024, Apple-like squircle radius
FONT_CANDIDATES = [
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\tahomabd.ttf",
]


def load_font(size):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


def gradient_background(size):
    """Diagonal 135° violet gradient."""
    try:
        import numpy as np
        yy, xx = np.mgrid[0:size, 0:size]
        t = ((xx + yy) / (2 * (size - 1)))[:, :, None]
        a = np.array(GRAD_A, dtype=float)
        b = np.array(GRAD_B, dtype=float)
        arr = (a * (1 - t) + b * t).astype("uint8")
        return Image.fromarray(arr, "RGB")
    except Exception:
        img = Image.new("RGB", (size, size))
        px = img.load()
        for y in range(size):
            row = y / (2 * (size - 1))
            for x in range(size):
                t = row + x / (2 * (size - 1))
                px[x, y] = tuple(int(GRAD_A[i] + (GRAD_B[i] - GRAD_A[i]) * t) for i in range(3))
        return img


def rounded_mask(size, radius):
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return mask


def glass_overlay(size):
    """Top-edge light rim so the tile reads as lit glass."""
    overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    fade = int(size * 0.42)
    for y in range(fade):
        alpha = int(72 * (1 - y / fade) ** 1.6)
        draw.line([(0, y), (size, y)], fill=(255, 255, 255, alpha))
    # inner hairline stroke
    stroke = int(size * 0.006)
    inner = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(inner).rounded_rectangle(
        [stroke // 2, stroke // 2, size - 1 - stroke // 2, size - 1 - stroke // 2],
        radius=RADIUS - stroke // 2,
        outline=(255, 255, 255, 90),
        width=max(1, stroke),
    )
    overlay.alpha_composite(inner)
    return overlay


def draw_monogram(size, fill=(255, 255, 255, 255), with_badge=False):
    """White 'A' with a raised '+' — transparent background."""
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    f_a = load_font(int(size * 0.54))
    f_p = load_font(int(size * 0.27))
    txt_a, txt_p = "A", "+"

    def bbox(font, text):
        return draw.textbbox((0, 0), text, font=font)

    x0, y0, x1, y1 = bbox(f_a, txt_a)
    w_a, h_a = x1 - x0, y1 - y0
    px0, py0, px1, py1 = bbox(f_p, txt_p)
    w_p, h_p = px1 - px0, py1 - py0

    gap = int(size * 0.03)
    total = w_a + gap + w_p
    start_x = (size - total) // 2
    top_y = (size - h_a) // 2

    draw.text((start_x - x0, top_y - y0), txt_a, font=f_a, fill=fill)
    # '+' sits raised, aligned with the cap height of the A
    draw.text((start_x + w_a + gap - px0, top_y - py0), txt_p, font=f_p, fill=fill)

    if with_badge:
        r = int(size * 0.16)
        cx, cy = int(size * 0.80), int(size * 0.80)
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=RED + (255,))
        draw.ellipse(
            [cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 255, 230), width=max(1, int(size * 0.02))
        )
    return layer


def build_tile(size):
    """Full-colour app tile: gradient squircle + white monogram."""
    tile = gradient_background(size).convert("RGBA")
    tile.alpha_composite(glass_overlay(size))
    mask = rounded_mask(size, int(RADIUS * size / MASTER))
    tile.putalpha(mask)
    glyph = draw_monogram(size)
    tile.alpha_composite(glyph)
    return tile


def save_ico(image, path, sizes):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.save(path, format="ICO", sizes=[(s, s) for s in sizes])


def main():
    master = build_tile(MASTER)

    # --- installer / shortcut icon + generic size set -------------------
    master.resize((512, 512), Image.LANCZOS).save("build-helpers/images/icon.png")
    ico_sizes = [16, 24, 32, 48, 64, 128, 256]
    save_ico(master, "build-helpers/images/icon.ico", ico_sizes)

    icon_dir = "build-helpers/images/icons"
    os.makedirs(icon_dir, exist_ok=True)
    for s in [16, 24, 32, 48, 64, 96, 128, 256, 512, 1024]:
        master.resize((s, s), Image.LANCZOS).save(os.path.join(icon_dir, f"{s}x{s}.png"))

    # --- window icon used by the renderer / notifications ---------------
    for p in ["src/assets/images/icons/256x256.png", "build/assets/images/icons/256x256.png"]:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        master.resize((256, 256), Image.LANCZOS).save(p)

    # --- taskbar / window display icon ---------------------------------
    for base in ["src/assets/images/taskbar/win32", "build/assets/images/taskbar/win32"]:
        save_ico(master, os.path.join(base, "display.ico"), [16, 32, 48, 64, 128, 256])

    # --- system tray glyphs (white on transparent) ---------------------
    tray_sizes = [16, 32, 48, 64, 128, 256]
    for base in ["src/assets/images/tray/win32", "build/assets/images/tray/win32"]:
        plain = draw_monogram(MASTER, fill=(255, 255, 255, 255))
        save_ico(plain, os.path.join(base, "tray.ico"), tray_sizes)
        indirect = draw_monogram(MASTER, fill=(214, 226, 240, 255))
        save_ico(indirect, os.path.join(base, "tray-indirect.ico"), tray_sizes)
        unread = draw_monogram(MASTER, fill=(255, 255, 255, 255), with_badge=True)
        save_ico(unread, os.path.join(base, "tray-unread.ico"), tray_sizes)

    # --- vector logo ----------------------------------------------------
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="Ateendi+">
  <defs>
    <linearGradient id="ateendiGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#7367F0"/>
      <stop offset="100%" stop-color="#9B8CF8"/>
    </linearGradient>
    <linearGradient id="ateendiRim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.55"/>
      <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="228" fill="url(#ateendiGrad)"/>
  <rect x="4" y="4" width="1016" height="1016" rx="226" fill="url(#ateendiRim)"/>
  <rect x="7" y="7" width="1010" height="1010" rx="224" fill="none" stroke="#FFFFFF" stroke-opacity="0.38" stroke-width="7"/>
  <text x="472" y="742" text-anchor="middle" font-family="'Segoe UI','SF Pro Display',Arial,sans-serif"
        font-weight="700" font-size="560" fill="#FFFFFF">A</text>
  <text x="700" y="360" text-anchor="middle" font-family="'Segoe UI','SF Pro Display',Arial,sans-serif"
        font-weight="700" font-size="270" fill="#FFFFFF">+</text>
</svg>
"""
    for p in ["src/assets/images/logo.svg", "build/assets/images/logo.svg"]:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8") as fh:
            fh.write(svg)

    # report
    print("OK")
    for p in ["build-helpers/images/icon.ico", "build-helpers/images/icon.png"]:
        print(" ", p, os.path.getsize(p), "bytes")
    for p in sorted(glob.glob("build-helpers/images/icons/*.png")):
        print(" ", p, os.path.getsize(p))


if __name__ == "__main__":
    main()
