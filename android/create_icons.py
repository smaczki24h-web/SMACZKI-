from pathlib import Path
from urllib.request import urlopen
from PIL import Image

ROOT = Path(__file__).parent / "app" / "src" / "main" / "res"
URL = "https://raw.githubusercontent.com/smaczki24h-web/SMACZKI-/main/logo-smaczki.jpg"

with urlopen(URL, timeout=30) as response:
    logo = Image.open(response).convert("RGB")

def contain(size, margin=0.10):
    canvas = Image.new("RGB", (size, size), (0, 0, 0))
    max_w = int(size * (1 - 2 * margin))
    max_h = int(size * (1 - 2 * margin))
    scale = min(max_w / logo.width, max_h / logo.height)
    resized = logo.resize((max(1, int(logo.width * scale)), max(1, int(logo.height * scale))), Image.Resampling.LANCZOS)
    canvas.paste(resized, ((size - resized.width) // 2, (size - resized.height) // 2))
    return canvas

for density, size in {"mdpi":48, "hdpi":72, "xhdpi":96, "xxhdpi":144, "xxxhdpi":192}.items():
    folder = ROOT / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    contain(size, 0.06).save(folder / "ic_launcher.png", optimize=True)

drawable = ROOT / "drawable-nodpi"
drawable.mkdir(parents=True, exist_ok=True)
contain(432, 0.18).save(drawable / "ic_launcher_foreground.png", optimize=True)
print("Launcher icons generated from the current SMACZKI logo.")
