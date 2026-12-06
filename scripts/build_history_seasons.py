"""One-time build of nfl-history/<year>.json for the "Replay a past season" mode (2006-2025).
Same game layout as nfl-2026.json. Relocated teams use today's abbreviation (so divisions and logos work),
with the city they played in that year listed under "cities"."""
import csv, io, json, pathlib, urllib.request

SRC = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
OUT = pathlib.Path(__file__).resolve().parent.parent / "nfl-history"
MAP = {"SD": "LAC", "STL": "LA", "OAK": "LV", "LAR": "LA"}
CITY = {"SD": "San Diego", "STL": "St. Louis", "OAK": "Oakland"}


def num(v):
    try:
        return float(v) if "." in v else int(v)
    except (TypeError, ValueError):
        return None


def main():
    OUT.mkdir(exist_ok=True)
    rows = list(csv.DictReader(io.StringIO(urllib.request.urlopen(SRC, timeout=120).read().decode("utf-8"))))
    for y in range(2006, 2026):
        games, cities = [], {}
        for r in rows:
            if r["season"] != str(y):
                continue
            for side in ("home_team", "away_team"):
                if r[side] in CITY:
                    cities[MAP[r[side]]] = CITY[r[side]]
            games.append({
                "id": r["game_id"], "type": r["game_type"], "week": int(r["week"]), "date": r["gameday"],
                "day": r["weekday"][:3], "time": r["gametime"],
                "away": MAP.get(r["away_team"], r["away_team"]), "home": MAP.get(r["home_team"], r["home_team"]),
                "as": num(r["away_score"]), "hs": num(r["home_score"]),
                "spread": num(r["spread_line"]), "total": num(r["total_line"]), "site": r["location"],
            })
        games.sort(key=lambda g: (g["week"], g["date"], g["time"], g["id"]))
        reg = [g for g in games if g["type"] == "REG"]
        (OUT / f"{y}.json").write_text(json.dumps({"season": y, "cities": cities, "games": games}, separators=(",", ":")))
        print(y, len(reg), "regular-season games", cities)


if __name__ == "__main__":
    main()
