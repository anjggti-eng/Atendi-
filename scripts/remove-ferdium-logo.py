"""Ateendi+ — substitui os ultimos logos do Ferdium pelo monograma A+.

Gera:
  src/internal-server/public/images/logo.png   (pagina do servidor interno)
  branding/logo.png                            (README de branding)

E apaga os arquivos de logo antigos do Ferdium (beard/wordmark).
"""
import importlib.util
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

# reusa as funcoes do gerador de icones A+ sem rodar o main()
spec = importlib.util.spec_from_file_location("make_icons", "scripts/make-icons.py")
mk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mk)

tile = mk.build_tile(mk.MASTER)  # RGBA 1024, squircle violeta + "A+"

# --- PNGs ---------------------------------------------------------------
tile.resize((600, 600), mk.Image.LANCZOS).save("src/internal-server/public/images/logo.png")
tile.resize((512, 512), mk.Image.LANCZOS).save("branding/logo.png")
print("logo.png gerado (600 + 512)")

# --- apaga os logos do Ferdium -----------------------------------------
for p in [
    "src/assets/images/sm.png",          # sobra grande, sem nenhuma referencia
    "branding/beard.png",                # barba do Ferdium
    "branding/Ferdium.svg",              # wordmark
    "branding/ferdium-resources.svg",    # recursos vetoriais do Ferdium
    "branding/Ferdium.afphoto",          # arquivo-fonte do Affinity
]:
    if os.path.exists(p):
        os.remove(p)
        print("removido:", p)
