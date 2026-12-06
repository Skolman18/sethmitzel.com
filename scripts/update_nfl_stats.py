"""Build nfl-2026-stats.json: real player box scores for every finished 2026 game (nflverse weekly player stats).
Stat order (S): cmp, att, pass yds, pass td, int thrown, sacked, carries, rush yds, rush td,
rec, targets, rec yds, rec td, tackles, sacks, def int, passes defended."""
import csv, io, json, pathlib, urllib.request

SRC = "https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_2026.csv"
OUT = pathlib.Path(__file__).resolve().parent.parent / "nfl-2026-stats.json"
COLS = ["completions", "attempts", "passing_yards", "passing_tds", "passing_interceptions", "sacks_suffered",
        "carries", "rushing_yards", "rushing_tds", "receptions", "targets", "receiving_yards", "receiving_tds",
        None, "def_sacks", "def_interceptions", "def_pass_defended"]


def n(v):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return 0
    return int(f) if f == int(f) else round(f, 1)


def main():
    raw = urllib.request.urlopen(SRC, timeout=120).read().decode("utf-8")
    players, pidx, games = [], {}, {}
    for r in csv.DictReader(io.StringIO(raw)):
        if r["season_type"] != "REG":
            continue
        vals = []
        for c in COLS:
            if c is None:
                vals.append(n(r["def_tackles_solo"]) + n(r["def_tackle_assists"]))
            else:
                vals.append(n(r[c]))
        if not any(vals):
            continue
        pid = r["player_id"]
        if pid not in pidx:
            pidx[pid] = len(players)
            players.append([r["player_display_name"] or r["player_name"], r["position"] or r["position_group"], r["position_group"], pid])
        while vals and vals[-1] == 0:
            vals.pop()
        games.setdefault(r["game_id"], []).append([pidx[pid], r["team"]] + vals)
    new = json.dumps({"season": 2026, "players": players, "games": games}, separators=(",", ":"))
    if not OUT.exists() or OUT.read_text() != new:
        OUT.write_text(new)
        print("nfl-2026-stats.json updated:", len(games), "games,", len(players), "players")
    else:
        print("stats: no change")


if __name__ == "__main__":
    main()
