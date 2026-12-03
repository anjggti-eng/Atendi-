"""Ateendi+ — substitui os assets visuais restantes do Ferdium para macOS.

Gera:
  build-helpers/images/icon.icns          <- icone do app (monograma A+)
  build-helpers/images/dmgInstaller.tiff  <- fundo da janela do instalador .dmg

E apaga assets de marca antigos que nao sao usados por nenhum build.
"""
import importlib.util
import os

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

spec = importlib.util.spec_from_file_location("make_icons", "scripts/make-icons.py")
mk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mk)

VIOLETA = (0x73, 0x67, 0xF0)
IRIS = (0x9B, 0x8C, 0xF8)

# --- icone macOS --------------------------------------------------------
tile = mk.build_tile(1024)
tile.save("build-helpers/images/icon.icns")
print("icon.icns gerado")

# --- fundo do DMG (600x400, estilo Apple) -------------------------------
W, H = 600, 400
base = Image.new("RGB", (W, H))
px = base.load()
for y in range(H):
    for x in range(W):
        t = (x + y) / (W + H - 2)  # diagonal 45deg: claro em cima/esquerda
        # de #FBFAFF (muito claro) para um lavanda suave
        r = int(251 + (0xE4 - 251) * t)
        g = int(250 + (0xE0 - 250) * t)
        b = int(255 + (0xFF - 255) * t)
        px[x, y] = (r, g, b)

# brilho radial suave no canto superior direito
glow = Image.new("L", (W, H), 0)
gd = ImageDraw.Draw(glow)
gd.ellipse([W - 320, -160, W + 160, 320], fill=70)
glow = glow.filter(ImageFilter.GaussianBlur(60))
base = Image.composite(Image.new("RGB", (W, H), (255, 255, 255)), base, glow)

draw = ImageDraw.Draw(base)

# selo A+ (versao pequena com sombra)
badge = mk.build_tile(160).convert("RGBA")
shadow = Image.new("RGBA", (badge.width + 60, badge.height + 60), (0, 0, 0, 0))
sd = ImageDraw.Draw(shadow)
sd.rectangle([34, 46, 34 + 140, 46 + 140], fill=(43, 36, 103, 90))
shadow = shadow.filter(ImageFilter.GaussianBlur(18))
base.paste(shadow, (36, 44), shadow)
base.paste(badge, (48, 56), badge)

# wordmark "Ateendi+"
try:
    font = mk.load_font(34)
    font_small = mk.load_font(15)
except Exception:  # pragma: no cover
    font = font_small = None

draw.text((232, 74), "Ateendi+", font=font, fill=VIOLETA)
draw.text((234, 118), "Seus apps de conversa em um so lugar", font=font_small, fill=(98, 92, 138))

# rodape discreto
draw.text((48, H - 34), "Arraste para a pasta Aplicativos", font=font_small, fill=(120, 114, 160))

base.save("build-helpers/images/dmgInstaller.tiff")
print("dmgInstaller.tiff gerado", base.size)

# --- apaga assets de marca antigos sem uso ------------------------------
for p in [
    "build-helpers/images/win-app-ico.ico",
    "build-helpers/images/win-installer-loading-splash.gif",
    "branding/darwin-20-icons-lo-res.xcf",
    "branding/darwin-20-icons.xcf",
    "branding/dmgInstaller.psd",
    "branding/download.png",
    "branding/download.psd",
    "branding/opencollective-header.jpg",
    "branding/social-preview.psd",
    "branding/twitter-header.jpg",
]:
    if os.path.exists(p):
        os.remove(p)
        print("removido:", p)
