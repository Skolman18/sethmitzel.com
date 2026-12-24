"""Refresh official NFL headshot paths from nflverse. Uses the same NFL_CACHE as multiverse.py."""

import csv, io, json, os, re, urllib.request
from pathlib import Path

out = Path(__file__).resolve().parents[1] / "nfl-multiverse/headshots.json"
name = "rosters/roster_2026.csv"
cached = Path(os.environ.get("NFL_CACHE", "")) / name
if os.environ.get("NFL_CACHE") and cached.exists():
    text = cached.read_text(encoding="utf-8-sig")
else:
    url = "https://github.com/nflverse/nflverse-data/releases/download/" + name
    with urllib.request.urlopen(url) as r:
        text = r.read().decode("utf-8-sig")
# Players who have left a roster keep their last photo for older timelines.
shots = json.loads(out.read_text()) if out.exists() else {}
pattern = re.compile(
    r"https://static\.www\.nfl\.com/image/(upload|private)/[^/]+/((?:v\d+/)?league/[\w-]+)$"
)
for r in csv.DictReader(io.StringIO(text)):
    m = pattern.match(r["headshot_url"])
    if m and r["gsis_id"]:
        shots[r["gsis_id"]] = m[1] + "/" + m[2]
assert len(shots) > 2000
out.write_text(json.dumps(dict(sorted(shots.items())), separators=(",", ":")))
print(len(shots), "headshots")
