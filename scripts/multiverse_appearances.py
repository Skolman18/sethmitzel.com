"""Build 1999-2025 games played for player profiles. Uses the same NFL_CACHE as multiverse.py.

Snap counts (2013 on) catch linemen and special teamers who record no statistics.
Earlier seasons count games with a recorded statistic. That misses most of a
lineman's games, so linemen and long snappers have no count before 2013.
"""

import csv, gzip, json, os, tempfile, urllib.request
from collections import defaultdict
from pathlib import Path

tmp = tempfile.TemporaryDirectory()
cache = Path(os.environ.get("NFL_CACHE", tmp.name))
root = Path(__file__).resolve().parents[1] / "nfl-multiverse"
codes = dict(STL="LA", LAR="LA", SD="LAC", OAK="LV", JAC="JAX", WSH="WAS", SL="LA")
codes.update(BLT="BAL", CLV="CLE", HST="HOU", ARZ="ARI")


def rows(name):
    file = cache / (name + ".csv")
    if not file.exists():
        file.parent.mkdir(exist_ok=True, parents=True)
        urllib.request.urlretrieve(
            "https://github.com/nflverse/nflverse-data/releases/download/"
            + name
            + ".csv",
            file,
        )
    with file.open(encoding="utf-8-sig") as f:
        yield from csv.DictReader(f)


people = json.load(open(root / "season.json"))["players"]
ids = {}
for y in range(2012, 2026):
    for r in rows(f"rosters/roster_{y}"):
        if r["pfr_id"] and r["gsis_id"] in people:
            ids[r["pfr_id"]] = r["gsis_id"]
played = defaultdict(set)
for y in range(1999, 2026):
    for r in rows(f"stats_player/stats_player_week_{y}"):
        if r["player_id"] in people:
            t = codes.get(r["team"], r["team"])
            played[r["player_id"], y, t, r["season_type"] != "REG"].add(int(r["week"]))
    if y < 2013:
        continue
    seen = defaultdict(dict)
    for key, weeks in played.items():
        if key[1] == y:
            seen[key[0]][key] = weeks
    snaps_file = sorted(
        rows(f"snap_counts/snap_counts_{y}"), key=lambda r: int(r["week"])
    )
    for r in snaps_file:
        pid = ids.get(r["pfr_player_id"])
        snaps = sum(float(r[k] or 0) for k in ("offense_snaps", "defense_snaps", "st_snaps"))
        if pid and snaps:
            w, post = int(r["week"]), r["game_type"] != "REG"
            t = codes.get(r["team"], r["team"])
            # Some playoff rows list the wrong club, so follow the player's own season.
            clubs = {c: max(v) for (i, yr, c, p), v in seen[pid].items() if not p}
            if post and clubs:
                t = max(clubs, key=clubs.get)
            played[pid, y, t, post].add(w)
            seen[pid][pid, y, t, post] = played[pid, y, t, post]
data = defaultdict(list)
for (pid, y, t, post), weeks in sorted(played.items()):
    if y < 2013 and people[pid]["role"] in ("T", "G", "C", "OT", "LS"):
        continue
    assert len(weeks) <= (4 if post else 17), (pid, y, t, weeks)
    data[pid].append([y, t, post, len(weeks)])
assert len(data) > 1500
(root / "appearances.gz").write_bytes(
    gzip.compress(json.dumps(data, separators=(",", ":")).encode(), mtime=0)
)
print(len(data), "players")
