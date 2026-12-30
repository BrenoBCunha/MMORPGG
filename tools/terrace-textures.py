# Derivados CC0. Executar na raiz do projeto com Pillow.
from pathlib import Path
from zipfile import ZipFile
from PIL import Image, ImageOps

root = Path("local-assets/environment/sources/terrain")
out = Path("public/terraces")
out.mkdir(exist_ok=True)
for name, archive, file, shadows, highlights in [
    ("a", "Rock030_2K-PNG", "Rock030_2K-PNG_Color.png", "#28282a", "#ccc9c2"),
    ("b", "aerial_rocks_02_2k.blend", "textures/aerial_rocks_02_diff_2k.jpg", "#262a1b", "#a8b96c"),
    ("c", "rock_face_2k.blend", "textures/rock_face_diff_2k.jpg", "#35231d", "#e4a773"),
]:
    with ZipFile(root / (archive + ".zip")) as source:
        with source.open(file) as data:
            rgb = Image.open(data).convert("RGB").resize((256, 256), Image.Resampling.LANCZOS)
    light = ImageOps.autocontrast(rgb.convert("L"), cutoff=2)
    tone = ImageOps.colorize(light, shadows, highlights)
    Image.blend(rgb, tone, .76).save(out / (name + ".jpg"), quality=92)
