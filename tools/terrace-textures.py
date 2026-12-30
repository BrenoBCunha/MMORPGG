# Derivados CC0. Executar na raiz do projeto com Pillow.
from pathlib import Path
from zipfile import ZipFile
from PIL import Image, ImageOps

root = Path("local-assets/environment/sources/terrain")
out = Path("public/terraces")
out.mkdir(exist_ok=True)
for name, archive, file, shadows, highlights in [
    ("a", "Rock030_2K-PNG", "Rock030_2K-PNG_Color.png", "#28282a", "#ccc9c2"),
    ("027", "Rock027_2K-PNG", "Rock027_2K-PNG_Color.png", "#292726", "#ccc5b4"),
    ("058", "Rock058_2K-PNG", "Rock058_2K-PNG_Color.png", "#302d2a", "#d4c3ab"),
    ("dry", "dry_ground_rocks_2k.blend", "textures/dry_ground_rocks_diff_2k.jpg", "#382d24", "#d0ae80"),
    ("mud", "dry_mud_field_001_2k.blend", "textures/dry_mud_field_001_diff_2k.jpg", "#332721", "#bf9d76"),
    ("c", "rock_face_2k.blend", "textures/rock_face_diff_2k.jpg", "#35231d", "#e4a773"),
]:
    with ZipFile(root / (archive + ".zip")) as source:
        with source.open(file) as data:
            rgb = Image.open(data).convert("RGB").resize((256, 256), Image.Resampling.LANCZOS)
    light = ImageOps.autocontrast(rgb.convert("L"), cutoff=2)
    tone = ImageOps.colorize(light, shadows, highlights)
    Image.blend(rgb, tone, .76 if name in ("a", "c") else .34).save(out / (name + ".jpg"), quality=92)
