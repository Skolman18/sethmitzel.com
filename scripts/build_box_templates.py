"""Build nfl-box-templates.json: real team box-score totals from every 2026 regular-season game so far.
The Playoff Predictor builds a projected box score by picking a real game where a team scored about the
same as the score you picked, so team totals (and how they move with the score) come from real games.
Row: [points, opp points, att, cmp, pass yds, pass td, int, sacked, carries, rush yds, rush td,
      tackles made by the other defense, passes defended by the other defense]"""
import csv, io, json, pathlib, urllib.request
from collections import defaultdict

REL = "https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_{}.csv"
GAMES = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
OUT = pathlib.Path(__file__).resolve().parent.parent / "nfl-box-templates.json"
YEARS = (2026,)   # past seasons are in nfl-box-history.json (scripts/build_box_history.py)


def get(url):
    return urllib.request.urlopen(url, timeout=180).read().decode("utf-8")


def main():
    score = {}
    for r in csv.DictReader(io.StringIO(get(GAMES))):
        if r["season"].isdigit() and int(r["season"]) in YEARS and r["home_score"] != "":
            score[(r["game_id"], r["home_team"])] = (int(r["home_score"]), int(r["away_score"]))
            score[(r["game_id"], r["away_team"])] = (int(r["away_score"]), int(r["home_score"]))
    off = defaultdict(lambda: [0.0] * 9)
    deff = defaultdict(lambda: [0.0, 0.0])
    opp_of = {}
    for y in YEARS:
        for r in csv.DictReader(io.StringIO(get(REL.format(y)))):
            if r["season_type"] != "REG":
                continue
            f = lambda k: float(r[k] or 0)
            key = (r["game_id"], r["team"])
            opp_of[key] = (r["game_id"], r["opponent_team"])
            v = off[key]
            for i, c in enumerate(["attempts", "completions", "passing_yards", "passing_tds", "passing_interceptions",
                                   "sacks_suffered", "carries", "rushing_yards", "rushing_tds"]):
                v[i] += f(c)
            d = deff[key]
            d[0] += f("def_tackles_solo") + f("def_tackle_assists")
            d[1] += f("def_pass_defended")
    rows = []
    for key, v in off.items():
        if key not in score or v[0] < 8:
            continue
        o = opp_of.get(key)
        d = deff.get(o, [0, 0])
        if d[0] < 30:
            continue
        pts, opp = score[key]
        rows.append([pts, opp] + [round(x) for x in v] + [round(d[0]), round(d[1])])
    rows.sort()
    OUT.write_text(json.dumps({"years": list(YEARS), "rows": rows}, separators=(",", ":")))
    print("templates:", len(rows))


if __name__ == "__main__":
    main()
