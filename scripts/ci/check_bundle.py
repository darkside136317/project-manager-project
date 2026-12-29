"""Size budget of the built SPA (M13 U7, docs/HIEU_NANG.md): fails when the first load grows past it.

    cd apps/project_manager/frontend && npm run build && python ../../../scripts/ci/check_bundle.py

Reads the Vite manifest in project_manager/public/spa. The first load is the main JS and CSS (and the fonts the CSS
names); pages loaded on demand (router.js `page`) each have their own, smaller budget.
"""

from __future__ import annotations

import gzip
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPA = ROOT / "apps" / "project_manager" / "project_manager" / "public" / "spa"
KB = 1024

BUDGET = {
    "main JS": (780 * KB, 235 * KB),  # (raw, gzip)
    "main CSS": (60 * KB, 14 * KB),
    "fonts": (80 * KB, None),
    "on-demand page": (60 * KB, 20 * KB),  # each
}


def sizes(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    return len(data), len(gzip.compress(data, 9))


def main() -> int:
    manifest_path = SPA / ".vite" / "manifest.json"
    if not manifest_path.exists():
        print(f"no build at {SPA} (run npm run build first)")
        return 1
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    entry = manifest["src/main.js"]
    rows: list[tuple[str, str, int, int]] = []
    rows.append(("main JS", entry["file"], *sizes(SPA / entry["file"])))
    for css in entry.get("css", []):
        rows.append(("main CSS", css, *sizes(SPA / css)))
    fonts = sum((SPA / asset).stat().st_size for asset in entry.get("assets", []) if asset.endswith(".woff2"))
    rows.append(("fonts", "*.woff2", fonts, 0))
    for key, chunk in sorted(manifest.items()):
        if chunk.get("isDynamicEntry"):
            rows.append(("on-demand page", key.rsplit("/", 1)[-1], *sizes(SPA / chunk["file"])))
        elif key != "src/main.js" and chunk.get("file", "").endswith(".js"):  # code several on-demand pages share
            rows.append(("on-demand page", f"shared {chunk['file'].rsplit('/', 1)[-1]}", *sizes(SPA / chunk["file"])))

    problems = 0
    for kind, name, raw, packed in rows:
        raw_cap, gzip_cap = BUDGET[kind]
        over = raw > raw_cap or (gzip_cap is not None and packed > gzip_cap)
        problems += over
        cap = f"{raw_cap // KB} KB" + (f" / {gzip_cap // KB} KB gzip" if gzip_cap else "")
        size = f"{raw / KB:.0f} KB" + (f" / {packed / KB:.0f} KB gzip" if packed else "")
        print(f"{'OVER' if over else 'ok  '} {kind:15} {name:40} {size:>22}  (budget {cap})")
    if problems:
        print(f"\n{problems} file(s) over budget: load the page on demand, or raise the budget in docs/HIEU_NANG.md with a reason")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
