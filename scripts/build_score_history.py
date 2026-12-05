"""Build nfl-scores.json: how often each real NFL final score happened (2010-2025, regular season + playoffs).
The Playoff Predictor samples from this so made-up scores are ones that have actually happened."""
import csv, io, json, pathlib, urllib.request
from collections import Counter
SRC = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
raw = urllib.request.urlopen(SRC, timeout=60).read().decode("utf-8")
wins, ties = Counter(), Counter()
for r in csv.DictReader(io.StringIO(raw)):
    if not ("2010" <= r["season"] <= "2025") or r["home_score"] == "":
        continue
    h, a = int(r["home_score"]), int(r["away_score"])
    if h == a: ties[h] += 1
    else: wins[(max(h, a), min(h, a))] += 1
out = {"from": "2010-2025", "wins": [[w, l, n] for (w, l), n in sorted(wins.items())], "ties": [[s, n] for s, n in sorted(ties.items())]}
pathlib.Path(__file__).resolve().parent.parent.joinpath("nfl-scores.json").write_text(json.dumps(out, separators=(",", ":")))
print(len(wins), "winning scores,", sum(ties.values()), "ties")
