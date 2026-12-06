"""Build nfl-2026-roster.json: who is on each team right now and who can play.
From nflverse weekly rosters (53-man roster + reserve lists), the official weekly injury report,
and the daily depth charts.
players: gsis_id -> [name, position, team, status, ir_since_week, depth_position, depth_rank, injury]
status: A active, Q questionable, D doubtful, O out (injury report), IR reserve list (IR/PUP/NFI), S suspended/other reserve"""
import csv, io, json, pathlib, urllib.request
from collections import defaultdict

BASE = "https://github.com/nflverse/nflverse-data/releases/download/"
OUT = pathlib.Path(__file__).resolve().parent.parent / "nfl-2026-roster.json"


def rows(path):
    return list(csv.DictReader(io.StringIO(urllib.request.urlopen(BASE + path, timeout=300).read().decode("utf-8"))))


def main():
    roster = rows("weekly_rosters/roster_weekly_2026.csv")
    roster = [r for r in roster if r["game_type"] == "REG"]
    W = max(int(r["week"]) for r in roster)
    by_player = defaultdict(dict)
    for r in roster:
        by_player[r["gsis_id"]][int(r["week"])] = r
    inj = rows("injuries/injuries_2026.csv")
    IW = max(int(r["week"]) for r in inj if r["season_type"] == "REG")
    report = {r["gsis_id"]: r for r in inj if int(r["week"]) == IW and r["season_type"] == "REG"}
    depth = rows("depth_charts/depth_charts_2026.csv")
    last_dt = {}
    for d in depth:
        last_dt[d["team"]] = max(last_dt.get(d["team"], ""), d["dt"])
    dep = {}
    for d in depth:
        if d["dt"] != last_dt[d["team"]] or not d["gsis_id"]:
            continue
        if d["pos_abb"] in ("PR", "KR", "H", "LS", "K", "P", "KO", "PK"):
            continue                       # special-teams slots don't say what a player's real role is
        rank = int(d["pos_rank"] or 9)
        cur = dep.get(d["gsis_id"])
        if cur is None or rank < cur[1]:
            dep[d["gsis_id"]] = [d["pos_abb"], rank]
    players = {}
    for gid, weeks in by_player.items():
        r = weeks.get(W)
        if not r or not gid or r["status"] not in ("ACT", "RES", "INA", "EXE"):
            continue
        st = "A"
        if r["status"] == "RES":
            st = "IR" if r["status_description_abbr"].startswith("R") else "S"
            since = W
            while since - 1 in weeks and weeks[since - 1]["status"] == "RES" and weeks[since - 1]["team"] == r["team"]:
                since -= 1
        else:
            since = 0
            rs = (report.get(gid) or {}).get("report_status", "")
            if IW >= W - 1:
                st = {"Out": "O", "Doubtful": "D", "Questionable": "Q"}.get(rs, "A")
        injury = (report.get(gid) or {}).get("report_primary_injury", "")
        dp = dep.get(gid, ["", 9])
        players[gid] = [r["full_name"], r["position"], r["team"], st, since, dp[0], dp[1], injury]
    new = json.dumps({"week": W, "injury_week": IW, "players": players}, separators=(",", ":"))
    if not OUT.exists() or OUT.read_text() != new:
        OUT.write_text(new)
        print("nfl-2026-roster.json updated:", len(players), "players, roster week", W, "injury week", IW)
    else:
        print("roster: no change")


if __name__ == "__main__":
    main()
