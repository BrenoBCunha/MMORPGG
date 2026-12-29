from pathlib import Path
old=Path('tools/m2510/inspect_models.py').read_text()
src=Path('local-assets/environment/sources/structures').resolve()
exec(old.replace("local-assets/m2510","local-assets/m2511").replace("(out/'sources')","src"))