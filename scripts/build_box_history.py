"""One-time build of nfl-box-history.json from 20 seasons (2006-2025) of nflverse weekly player stats.
  rows:   real team box-score totals, same layout as nfl-box-templates.json, plus season at the end
  shares: average season share of team totals by depth rank (targets, carries, tackles, sacks, INTs, PDs),
          used to pull small-sample player rates back toward what's normal for their role
  bench:  20-year league-leader and single-game benchmarks (17-game basis), for checking the projections
Past seasons don't change, so this only needs re-running to extend the range."""
import csv, io, json, pathlib, urllib.request
from collections import defaultdict

REL = "https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_{}.csv"
GAMES = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
OUT = pathlib.Path(__file__).resolve().parent.parent / "nfl-box-history.json"
YEARS = range(2006, 2026)
RANKS = {"tgt": 9, "car": 5, "tkl": 22, "dsk": 8, "dint": 6, "pd": 10}


def get(url):
    return urllib.request.urlopen(url, timeout=300).read().decode("utf-8")


def main():
    score = {}
    for r in csv.DictReader(io.StringIO(get(GAMES))):
        if r["season"].isdigit() and int(r["season"]) in YEARS and r["home_score"] != "":
            score[(r["game_id"], r["home_team"])] = (int(r["home_score"]), int(r["away_score"]))
            score[(r["game_id"], r["away_team"])] = (int(r["away_score"]), int(r["home_score"]))
    rows, acc = [], {k: defaultdict(list) for k in RANKS}
    for y in YEARS:
        off = defaultdict(lambda: [0.0] * 9); deff = defaultdict(lambda: [0.0, 0.0]); opp_of = {}
        pt = defaultdict(lambda: defaultdict(lambda: [0.0] * 6)); tt = defaultdict(lambda: [0.0] * 6)
        for r in csv.DictReader(io.StringIO(get(REL.format(y)))):
            if r["season_type"] != "REG":
                continue
            f = lambda k: float(r[k] or 0)
            key = (r["game_id"], r["team"]); opp_of[key] = (r["game_id"], r["opponent_team"])
            for i, c in enumerate(["attempts", "completions", "passing_yards", "passing_tds", "passing_interceptions",
                                   "sacks_suffered", "carries", "rushing_yards", "rushing_tds"]):
                off[key][i] += f(c)
            tk = f("def_tackles_solo") + f("def_tackle_assists")
            deff[key][0] += tk; deff[key][1] += f("def_pass_defended")
            v = (f("targets"), f("carries"), tk, f("def_sacks"), f("def_interceptions"), f("def_pass_defended"))
            for i in range(6):
                pt[r["team"]][r["player_id"]][i] += v[i]; tt[r["team"]][i] += v[i]
        for key, v in off.items():
            d = deff.get(opp_of.get(key), [0, 0])
            if key in score and v[0] >= 8 and d[0] >= 30:
                rows.append(list(score[key]) + [round(x) for x in v] + [round(d[0]), round(d[1]), y])
        for team, players in pt.items():
            for i, k in enumerate(RANKS):
                tot = tt[team][i]
                if tot <= 0:
                    continue
                vals = sorted((p[i] / tot for p in players.values() if p[i] > 0), reverse=True)
                for rk in range(RANKS[k]):
                    acc[k][rk].append(vals[rk] if rk < len(vals) else 0)
        print(y, len(rows))
    shares = {k: [round(sum(v) / len(v), 4) for _, v in sorted(d.items())] for k, d in acc.items()}
    OUT.write_text(json.dumps({"years": [YEARS[0], YEARS[-1]], "shares": shares, "rows": rows}, separators=(",", ":")))
    print("rows:", len(rows))


if __name__ == "__main__":
    main()
