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


def fit(rows, teams, home_term, decay_from, iters=400, ridge=0.5):
    """Weighted least squares by coordinate descent (no numpy needed).
    rows: (home, away, value, week, neutral). Model: value = base + home_term*(1-neutral)*h + a[home] +/- a[away]."""
    sign = -1 if home_term else 1          # spreads: home minus away; totals: home plus away
    a = {t: 0.0 for t in teams}
    w = [0.83 ** max(0, decay_from - r[3]) for r in rows]     # recent weeks count more (tuned on held-out weeks)
    base = sum(r[2] * wi for r, wi in zip(rows, w)) / sum(w) if not home_term else 0.0
    hfa = 1.5
    for _ in range(iters):
        if home_term:
            num = sum(wi * (r[2] - (a[r[0]] - a[r[1]])) for r, wi in zip(rows, w) if not r[4])
            den = sum(wi for r, wi in zip(rows, w) if not r[4])
            hfa = num / den if den else 1.5
        else:
            base = sum(wi * (r[2] - a[r[0]] - a[r[1]]) for r, wi in zip(rows, w)) / sum(w)
        for t in teams:
            num = den = 0.0
            for r, wi in zip(rows, w):
                if t not in (r[0], r[1]):
                    continue
                pred_wo = (hfa * (not r[4]) if home_term else base)
                if home_term:
                    other = -a[r[1]] if r[0] == t else a[r[0]]
                    coef = 1 if r[0] == t else -1
                else:
                    other = a[r[1]] if r[0] == t else a[r[0]]
                    coef = 1
                num += wi * coef * (r[2] - pred_wo - other)
                den += wi
            a[t] = num / (den + ridge)
        if home_term:   # ratings are relative: center them
            m = sum(a.values()) / len(a)
            for t in a: a[t] -= m
    return a, (hfa if home_term else base)


def add_projected_lines(games):
    """Projected spread and total for games that don't have a real line yet,
    from team ratings fit to every line posted so far this season."""
    reg = [g for g in games if g["type"] == "REG"]
    teams = sorted({g["home"] for g in reg})
    lined = [g for g in reg if g["spread"] is not None]
    if len(lined) < 40:
        return
    last = max(g["week"] for g in lined)
    sp_rows = [(g["home"], g["away"], g["spread"], g["week"], g["site"] == "Neutral") for g in lined]
    rating, hfa = fit(sp_rows, teams, True, last)
    tot_rows = [(g["home"], g["away"], g["total"], g["week"], False) for g in lined if g.get("total") is not None]
    off, base = fit(tot_rows, teams, False, last) if tot_rows else ({t: 0 for t in teams}, 44.0)
    for g in reg:
        if g["spread"] is None:
            v = rating[g["home"]] - rating[g["away"]] + (0 if g["site"] == "Neutral" else hfa)
            g["pspread"] = round(v * 2) / 2        # half points, like a real line
        if g.get("total") is None:
            g["ptotal"] = round((base + off[g["home"]] + off[g["away"]]) * 2) / 2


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
    add_projected_lines(games)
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
