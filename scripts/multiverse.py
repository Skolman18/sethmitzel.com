"""Build a completed-week NFL snapshot. Optional NFL_CACHE points to raw CSVs."""

import csv, datetime, json, os, statistics, tempfile, urllib.request
from collections import defaultdict, Counter
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / "nfl-multiverse"
tmp = tempfile.TemporaryDirectory()
cache = Path(os.getenv("NFL_CACHE", tmp.name))


def rows(path):
    file = cache / (path + ".csv")
    if not file.exists():
        file.parent.mkdir(parents=True, exist_ok=True)
        url = (
            "https://raw.githubusercontent.com/nflverse/nfldata/master/data/"
            if path == "games"
            else "https://github.com/nflverse/nflverse-data/releases/download/"
        )
        urllib.request.urlretrieve(url + path + ".csv", file)
    with file.open(encoding="utf-8-sig") as f:
        yield from csv.DictReader(f)


def num(v):
    return float(v) if v and v != "NA" else 0


fields = dict(
    zip(
        "cmp att pass ptd int taken lost rush ry rtd rec tgt yards td solo ast tfl sack hit pick pd dtd ff fr fum kr ky pr py fg fga xp xpa punt puntY inside sttd pen penalty".split(),
        "completions attempts passing_yards passing_tds passing_interceptions sacks_suffered sack_yards_lost carries rushing_yards rushing_tds receptions targets receiving_yards receiving_tds def_tackles_solo def_tackle_assists def_tackles_for_loss def_sacks def_qb_hits def_interceptions def_pass_defended def_tds def_fumbles_forced fumble_recovery_opp fumbles_lost_total kickoff_returns kickoff_return_yards punt_returns punt_return_yards fg_made fg_att pat_made pat_att pt_att pt_yards pt_inside_20 special_teams_tds penalties penalty_yards".split(),
        strict=True,
    )
)


def line(r):
    d = {
        k: float(r[v]) if k == "sack" else int(float(r[v]))
        for k, v in fields.items()
        if num(r[v])
    }
    if "solo" in d or "ast" in d:
        d["tkl"] = d.get("solo", 0) + d.get("ast", 0)
    return d


schedule = [
    r
    for r in rows("games")
    if r["game_type"] == "REG" and 2021 <= int(r["season"]) <= 2026
]
games = {}
week = 0
for w in range(1, 19):
    group = [r for r in schedule if r["season"] == "2026" and int(r["week"]) == w]
    final = week == w - 1 and all(r["home_score"] and r["away_score"] for r in group)
    if final:
        week = w
    for r in group:
        g = dict(
            id=r["game_id"],
            week=w,
            home=r["home_team"],
            away=r["away_team"],
            date=r["gameday"],
            neutral=r["location"] == "Neutral",
        )
        if final:
            g.update(
                hs=int(r["home_score"]),
                **{"as": int(r["away_score"])},
                real=True,
                ot=int(r["overtime"] or 0),
                box={t: dict(lines={}) for t in [g["away"], g["home"]]}
            )
        games[g["id"]] = g
assert len(games) == 272 and week and len({g["id"] for g in games.values()}) == 272
assert all(g["week"] > week or g.get("real") for g in games.values())
cut = max(g["date"] for g in games.values() if g.get("real"))
teams = sorted({g["home"] for g in games.values()})
weekly = [
    r
    for r in rows("weekly_rosters/roster_weekly_2026")
    if r["game_type"] == "REG" and int(r["week"]) <= week
]
last = {t: max(int(r["week"]) for r in weekly if r["team"] == t) for t in teams}
draft = {r["gsis_id"]: r for r in rows("draft_picks/draft_picks")}
depth = {}
for r in rows("depth_charts/depth_charts_2026"):
    if r["dt"][:10] > cut or r["pos_abb"] in ("PR", "KR", "H"):
        continue
    key = (r["team"], r["gsis_id"])
    depth[key] = max(depth.get(key, ("", -99)), (r["dt"], -int(r["pos_rank"] or 9)))
inj = Counter()
priorOut = Counter()
report = {}
reports = defaultdict(list)
for year in range(2024, 2027):
    for r in rows("injuries/injuries_" + str(year)):
        if r.get("season_type", r.get("game_type")) != "REG" or (
            year == 2026 and int(r["week"]) > week
        ):
            continue
        i = r["gsis_id"]
        if year == 2025 and r["report_status"] == "Out":
            priorOut[i] += 1
        if r["report_status"]:
            inj[i] += 1
        if year == 2026 and r["report_status"] and i:
            reports[r["week"]].append(
                [i, r["team"], r["report_primary_injury"], r["report_status"]]
            )
        if year == 2026 and int(r["week"]) == last.get(r["team"]):
            report[i] = r

players = {}
for r in sorted(weekly, key=lambda r: int(r["week"])):
    i, t = r["gsis_id"], r["team"]
    if (
        not i
        or int(r["week"]) != last[t]
        or r["status"] not in ("ACT", "RES", "INA", "DEV", "EXE")
    ):
        continue
    a = report.get(i, {})
    players[i] = dict(
        id=i,
        t=t,
        name=r["full_name"],
        pos=r["position"],
        role=r["depth_chart_position"] or r["position"],
        status=r["status"],
        injury=a.get("report_primary_injury", ""),
        designation=a.get("report_status", ""),
        birth=r["birth_date"],
        height=r["height"],
        weight=r["weight"],
        college=r["college"],
        number=r["jersey_number"],
        year=r["rookie_year"],
        pick=r["draft_number"],
        round=draft.get(i, {}).get("round", ""),
        rank=-depth.get((t, i), ("", -9))[1],
        injuryWeeks=inj[i],
    )
snaps = defaultdict(Counter)
for r in rows("snap_counts/snap_counts_new_2026"):
    if int(r["week"]) <= week and r["game_type"] == "REG":
        i = r["gsis_id"]
        if i in players and r["game_id"] in games:
            appearances = games[r["game_id"]]["box"][r["team"]]["lines"]
            if num(r["offense_snaps"]) + num(r["defense_snaps"]) + num(r["st_snaps"]):
                appearances.setdefault(i, {})
        snaps[r["gsis_id"]].update(
            off=num(r["offense_snaps"]),
            defense=num(r["defense_snaps"]),
            special=num(r["st_snaps"]),
        )

weighted = defaultdict(Counter)
bench = []
for y in range(2021, 2027):
    totals = defaultdict(Counter)
    for r in rows("stats_player/stats_player_week_" + str(y)):
        if r["season_type"] != "REG" or (y == 2026 and int(r["week"]) > week):
            continue
        i, t = r["player_id"], r["team"]
        d = line(r)
        totals[i].update(d)
        if y >= 2024:
            weighted[i].update(
                {k: v * {2024: 0.3, 2025: 0.6, 2026: 1}[y] for k, v in d.items()}
            )
        if y == 2026:
            g = games[r["game_id"]]
            g["box"][t]["lines"][i] = d
            players.setdefault(
                i,
                dict(
                    id=i,
                    name=r["player_display_name"],
                    pos=r["position_group"],
                    role=r["position"],
                    t=t,
                    status="Former",
                    rank=9,
                ),
            )
    if y == 2026:
        break
    hist = [r for r in schedule if int(r["season"]) == y and r["home_score"]]
    scores = [int(r[k + "_score"]) for r in hist for k in ("home", "away")]
    wins = Counter(
        r["home_team"] if int(r["result"]) > 0 else r["away_team"]
        for r in hist
        if int(r["result"])
    )
    b = dict(
        points=statistics.mean(scores),
        spread=statistics.pstdev(scores),
        ot=sum(int(r["overtime"]) for r in hist) / len(hist),
        wins=max(wins.values()),
        winSD=statistics.pstdev(wins.values()),
    )
    for k, v in [
        ("pass", 4000),
        ("pass", 5000),
        ("ry", 1000),
        ("yards", 1000),
        ("sack", 15),
    ]:
        b[k] = max(d[k] for d in totals.values())
        b[k + str(v)] = sum(d[k] >= v for d in totals.values())
    # Upset = lower entering win percentage wins, from week 5 on.
    tally = defaultdict(lambda: [0, 0])
    upsets = []
    for r in sorted(hist, key=lambda r: int(r["week"])):
        a, h = tally[r["away_team"]], tally[r["home_team"]]
        delta = a[0] * h[1] - h[0] * a[1]
        diff = int(r["away_score"]) - int(r["home_score"])
        if int(r["week"]) >= 5 and diff and delta:
            upsets.append(diff * delta < 0)
        a[0] += 1 + (diff > 0) - (diff < 0)
        h[0] += 1 + (diff < 0) - (diff > 0)
        a[1] += 1
        h[1] += 1
    b["upsets"] = statistics.mean(upsets)
    if y == 2025:
        priorWins = dict(wins)
    bench.append(b)

for r in rows("stats_team/stats_team_week_2026"):
    if r["season_type"] == "REG" and int(r["week"]) <= week:
        games[r["game_id"]]["box"][r["team"]]["total"] = line(r)
drives = {}
for r in rows("pbp/play_by_play_2026"):
    if r["game_id"] not in games or int(r["week"]) > week:
        continue
    time = r["drive_time_of_possession"]
    if ":" in time and r["posteam"] in teams:
        m, s = time.split(":")
        drives[r["game_id"], r["fixed_drive"]] = (r["posteam"], int(m) * 60 + int(s))
for (gid, _), (t, n) in drives.items():
    box = games[gid]["box"][t]
    box["time"] = box.get("time", 0) + n
for g in games.values():
    for b in g.get("box", {}).values():
        assert len(b["lines"]) >= 11 and "total" in b and "time" in b, g["id"]

# Ratings are estimates. A regular starter's workload is ~60 snaps per game.
# Recent weighted sample sizes shrink efficiency toward position baselines.
# Draft signal fades after three years. OL/LS use participation, not tracking grades.
for i, p in players.items():
    d = weighted[i]
    pos = p["pos"]
    s = snaps[i]
    p["snaps"] = int(sum(s.values()))
    p["st"] = int(s["special"])
    usage = min(1, max(s["off"], s["defense"]) / (week * 55))
    if pos in ["P", "K", "LS"]:
        usage = min(1, s["special"] / (week * 7))
    age = (
        (
            datetime.date.fromisoformat(cut) - datetime.date.fromisoformat(p["birth"])
        ).days
        // 365
        if p.get("birth")
        else 26
    )
    p["age"] = age
    p["priorOut"] = priorOut[i]
    young = max(0, 1 - (2026 - int(p.get("year") or 2020)) / 3)
    pedigree = young * max(0, 1 - num(p.get("pick") or 300) / 160)
    base = (
        61
        + 17 * usage
        + 5 * (p["rank"] == 1)
        + 8 * pedigree
        - max(0, age - (34 if pos in ["QB", "K", "P"] else 30)) * 0.6
    )

    def rate(v):
        return round(min(99, max(0, base + v)))

    def excess(k, n, avg, prior):
        return (d[k] - avg * d[n]) / (d[n] + prior)

    if pos == "QB":
        a = dict(
            Accuracy=excess("cmp", "att", 0.64, 170) * 120,
            Arm=excess("pass", "att", 7, 170) * 6,
            Decisions=(d["ptd"] - 2 * d["int"]) / (d["att"] + 150) * 220,
            Pocket=-excess("taken", "att", 0.07, 180) * 160,
            Mobility=min(15, d["ry"] / 60) - 5,
        )
    elif pos in ("WR", "TE", "RB"):
        a = dict(
            Hands=excess("rec", "tgt", 0.65, 40) * 60,
            Routes=min(16, d["yards"] / 135) - 4,
            Separation=excess("yards", "tgt", 7, 60) * 3,
            Rushing=excess("ry", "rush", 4.2, 90) * 8,
            Finishing=min(15, (d["td"] + d["rtd"]) * 0.65) - 4,
        )
    elif pos in ("DL", "LB", "DB"):
        a = dict(
            Pressure=min(20, d["sack"] + d["hit"] * 0.14) - 4,
            Tackling=min(16, d["tkl"] / 13) - 6,
            Coverage=min(18, d["pd"] * 0.8 + d["pick"]) - 4,
            Disruption=min(18, d["tfl"] * 0.7 + d["ff"]) - 4,
        )
    elif pos == "K":
        a = dict(
            Accuracy=excess("fg", "fga", 0.85, 20) * 120,
            Conversion=excess("xp", "xpa", 0.95, 25) * 100,
        )
    elif pos == "P":
        a = dict(
            Power=excess("puntY", "punt", 46, 40) * 2,
            Placement=excess("inside", "punt", 0.4, 40) * 55,
        )
    elif pos == "LS":
        a = dict(Experience=min(10, p["st"] / 15))
    else:
        a = {
            "Pass blocking": usage * 9 - 3 - d["pen"] * 0.6,
            "Run blocking": usage * 7 - 2 - d["pen"] * 0.4,
        }
    p["attributes"] = {k: rate(v) for k, v in a.items()}
    p["ovr"] = round(statistics.mean(p["attributes"].values()))
    p["experience"] = max(0, 2026 - int(p.get("year") or 2026))
    p["use"] = {
        k: round(d[k], 1) for k in ("rush", "tgt", "kr", "pr", "att", "sack", "tkl")
    }
    p["durability"] = max(15, 95 - inj[i] * 3)
    p["risk"] = min(99, round(10 + inj[i] * 3))
    p["potential"] = min(99, p["ovr"] + max(0, 28 - age) + round(pedigree * 6))
staff = json.loads((root / "coaching-staffs.json").read_text())
assert len(teams) == 32 and all(
    sum(p["t"] == t and p["status"] == "ACT" for p in players.values()) >= 40
    for t in teams
)
data = dict(
    reports=reports,
    priorWins=priorWins,
    week=week,
    asOf=cut,
    rosterWeeks=last,
    players=players,
    games=list(games.values()),
    staff=staff["nfl"],
    staffDate=staff["asof"],
    bench=bench,
)
(out / "season.json").write_text(json.dumps(data, separators=(",", ":")))
print(cut, week, len(players), len(drives))
