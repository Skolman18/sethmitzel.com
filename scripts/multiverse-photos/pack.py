"""Combine reviewed PNGs into small cacheable files with source attributions."""

import json, sys
from pathlib import Path

cache = Path(sys.argv[1])
dest = Path(__file__).resolve().parents[2] / "nfl-multiverse/portraits"
dest.mkdir(exist_ok=True)
sources = json.loads((cache / "sources.json").read_text())
excluded = set(Path(__file__).with_name("excluded.txt").read_text().split())
index = {}
pack = bytearray()
part = 0
for path in sorted((cache / "cards").glob("*.png")):
    key = path.stem
    if key in excluded:
        continue
    info = sources[key]
    licenseUrl = (
        info["licenseUrl"].replace("http://", "https://")
        or "https://creativecommons.org/publicdomain/mark/1.0/"
    )
    assert licenseUrl.startswith("https://creativecommons.org/") and (
        info["licenseUrl"] or info["license"] == "Public domain"
    )
    png = path.read_bytes()
    assert png.startswith(b"\x89PNG")
    if len(pack) + len(png) > 425000:
        (dest / f"{part}.bin").write_bytes(pack)
        part += 1
        pack.clear()
    index[key] = [
        part,
        len(pack),
        len(png),
        info["credit"],
        info["file"],
        info["license"],
        licenseUrl,
    ]
    pack.extend(png)
(dest / f"{part}.bin").write_bytes(pack)
(dest / "index.json").write_text(
    json.dumps(index, ensure_ascii=False, separators=(",", ":"))
)
print(len(index), "portraits packed")
