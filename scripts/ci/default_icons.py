"""Draw the default app icons (frontend/public/icons) with the same code the server uses for a company's brand.

    python scripts/ci/default_icons.py           write the four PNG files
    python scripts/ci/default_icons.py --check   fail when the files differ from the drawing (needs Pillow)

Run it after changing services/icon_art.py or the default brand colour (services/branding.py DEFAULT_PRIMARY).
"""

import importlib.util
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "apps/project_manager/project_manager/project_manager/services/icon_art.py"
OUT = ROOT / "apps/project_manager/frontend/public/icons"
FILES = {"192": "icon-192.png", "512": "icon-512.png", "maskable": "icon-maskable-512.png", "apple": "apple-touch-icon.png"}
DEFAULT_PRIMARY = "#1d4ed8"  # services/branding.py


def main() -> int:
    spec = importlib.util.spec_from_file_location("icon_art", ART)
    art = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(art)
    from PIL import Image, ImageChops

    stale = []
    for kind, name in FILES.items():
        image = art.default_icon(kind, DEFAULT_PRIMARY)
        path = OUT / name
        if "--check" in sys.argv:
            current = Image.open(path).convert(image.mode) if path.exists() else None
            if current is None or current.size != image.size or ImageChops.difference(current, image).getbbox():
                stale.append(name)
        else:
            path.write_bytes(art.png(image))
            print(f"{path.relative_to(ROOT)}: {image.size[0]} px")
    if stale:
        print("Stale default icons (run scripts/ci/default_icons.py):", ", ".join(stale))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
