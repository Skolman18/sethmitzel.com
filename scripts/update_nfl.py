"""Refresh nfl-2026.json (schedule + final scores) for the NFL Playoff Predictor.

Source: nflverse's public games file. Run by .github/workflows/update-nfl.yml.
"""
import csv
import io
import json
import pathlib
import urllib.request

SEASON = "2026"
SRC = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
OUT = pathlib.Path(__file__).resolve().parent.parent / "nfl-2026.json"


def num(v):
    try:
        return float(v) if "." in v else int(v)
    except (TypeError, ValueError):
        return None


def main():
    raw = urllib.request.urlopen(SRC, timeout=60).read().decode("utf-8")
    games = []
    for r in csv.DictReader(io.StringIO(raw)):
        if r["season"] != SEASON:
            continue
        games.append({
            "id": r["game_id"],
            "type": r["game_type"],          # REG, WC, DIV, CON, SB
            "week": int(r["week"]),
            "date": r["gameday"],
            "day": r["weekday"][:3],
            "time": r["gametime"],
            "away": r["away_team"],
            "home": r["home_team"],
            "as": num(r["away_score"]),
            "hs": num(r["home_score"]),
            "spread": num(r["spread_line"]),  # + means home team favored
            "total": num(r["total_line"]),    # over/under
            "site": r["location"],            # Home or Neutral
        })
    games.sort(key=lambda g: (g["week"], g["date"], g["time"], g["id"]))
    reg = [g for g in games if g["type"] == "REG"]
    if len(reg) != 272:
        raise SystemExit(f"Expected 272 regular-season games, got {len(reg)}")
    new = json.dumps({"season": int(SEASON), "games": games}, separators=(",", ":"))
    if not OUT.exists() or OUT.read_text() != new:
        OUT.write_text(new)
        print("nfl-2026.json updated")
    else:
        print("no change")


if __name__ == "__main__":
    main()
