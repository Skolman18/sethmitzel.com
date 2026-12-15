"""One-time 1999–2025 history build. Uses the same NFL_CACHE as multiverse.py."""

import csv, gzip, json, os, tempfile, urllib.request
from collections import defaultdict, Counter
from pathlib import Path
import duckdb

tmp = tempfile.TemporaryDirectory()
cache = Path(os.environ.get("NFL_CACHE", tmp.name))
root = Path(__file__).resolve().parents[1] / "nfl-multiverse"


def get(name):
    file = cache / name
    if not file.exists():
        file.parent.mkdir(exist_ok=True, parents=True)
        url = (
            "https://raw.githubusercontent.com/nflverse/nfldata/master/data/"
            if name == "games.csv"
            else "https://github.com/nflverse/nflverse-data/releases/download/"
        )
        urllib.request.urlretrieve(url + name, file)
    return file


def rows(name):
    with get(name + ".csv").open(encoding="utf-8-sig") as f:
        yield from csv.DictReader(f)


def code(t):
    return dict(
        STL="LA",
        LAR="LA",
        SD="LAC",
        OAK="LV",
        LVR="LV",
        KAN="KC",
        GNB="GB",
        JAC="JAX",
        NWE="NE",
        NOR="NO",
        SFO="SF",
        TAM="TB",
        WFT="WAS",
        WSH="WAS",
        SDG="LAC",
        RAM="LA",
    ).get(t, t)


# Identical abbreviations to the live data builder.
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


people = json.load(open(root / "season.json"))["players"]
names = {}
drafts, honors, candidates = defaultdict(list), {}, {}
for r in rows("draft_picks/draft_picks"):
    y, pid, name = (
        int(r["season"]),
        r["gsis_id"] or r["pfr_player_id"],
        r["pfr_player_name"],
    )
    if y >= 1999:
        drafts[y].append([int(r["pick"]), int(r["round"]), code(r["team"]), pid, name])
    ap, pb = int(r["allpro"] or 0), int(r["probowls"] or 0)
    if ap + pb:
        honors[pid] = [ap, pb]
        if (
            r["hof"] == "FALSE"
            and pid not in people
            and int(r["to"] or 0) < 2026
            and int(r["to"] or 0) - y >= 4
        ):
            candidates[pid] = [
                name,
                int(r["to"]),
                ap,
                pb,
                int(r["w_av"] or 0),
                r["position"],
            ]

teams = defaultdict(
    lambda: defaultdict(lambda: dict(w=0, l=0, t=0, coach=[], post="", title=False))
)
games = defaultdict(dict)
(root / "logs").mkdir(exist_ok=True)
for r in rows("games"):
    y = int(r["season"])
    if y >= 2026:
        continue
    games[y][r["game_id"]] = [
        r["game_type"],
        int(r["week"]),
        r["gameday"],
        code(r["away_team"]),
        code(r["home_team"]),
        int(r["away_score"]),
        int(r["home_score"]),
    ]
    for side, other in (("home", "away"), ("away", "home")):
        t = code(r[side + "_team"])
        a = teams[y][t]
        coach = r[side + "_coach"]
        if coach and coach not in a["coach"]:
            a["coach"].append(coach)
        delta = int(r[side + "_score"]) - int(r[other + "_score"])
        if r["game_type"] == "REG":
            a["w" if delta > 0 else "l" if delta < 0 else "t"] += 1
        else:
            a["post"] = r["game_type"]
            a["title"] = a["post"] == "SB" and delta > 0

lines = defaultdict(Counter)
career = defaultdict(Counter)
records = defaultdict(dict)
keys = "pass ptd ry rtd yards td rec sack pick fg".split()


def track(t, mode, id, stats, y, w=0):
    book = records[t][mode] if mode in records[t] else records[t].setdefault(mode, {})
    for k, n in stats.items():
        if k in keys and n > book.get(k, [0])[0]:
            book[k] = [n, id, names[id], y, w]


for y in range(1999, 2026):
    logs = defaultdict(list)
    annual = defaultdict(Counter)
    for r in rows(f"stats_player/stats_player_week_{y}"):
        pid, t = r["player_id"], code(r["team"])
        if not pid or pid == "0" or t not in teams[y]:
            continue
        names[pid] = r["player_display_name"] or r["player_name"] or names.get(pid, pid)
        s = line(r)
        post = r["season_type"] != "REG"
        if pid in people:
            assert t in games[y][r["game_id"]][3:5], (pid, t, r["game_id"])
            logs[pid].append([r["game_id"], t, s])
            lines[pid, y, t, post].update(s)
        if post:
            continue
        track(t, "game", pid, s, y, int(r["week"]))
        annual[t, pid].update(s)
        career[t, pid].update(s)
    if logs:
        (root / "logs" / f"{y}.gz").write_bytes(
            gzip.compress(
                json.dumps(
                    dict(games=games[y], players=logs), separators=(",", ":")
                ).encode(),
                mtime=0,
            )
        )
    for (t, pid), s in annual.items():
        track(t, "season", pid, s, y)
    if y >= 2010:
        for r in rows(f"rosters/roster_{y}"):
            if r["gsis_id"] in people:
                lines[r["gsis_id"], y, code(r["team"]), False]
for (t, pid), s in career.items():
    track(t, "career", pid, s, None)
stats, injuries, cash = defaultdict(list), defaultdict(list), defaultdict(dict)
for (pid, y, t, post), s in lines.items():
    stats[pid].append([y, t, post, s])
for y in range(2018, 2026):
    seen = set()
    for r in rows(f"injuries/injuries_{y}"):
        pid = r["gsis_id"]
        key = (pid, r["report_primary_injury"])
        if pid in people and key[1] and key not in seen:
            injuries[pid].append([y, key[1]])
            seen.add(key)
# Take the latest reported row for each year to avoid double-counting extensions.
for pid, signed, history in duckdb.execute(
    "select gsis_id,year_signed,season_history from read_parquet(?) order by year_signed",
    [str(get("contracts/historical_contracts.parquet"))],
).fetchall():
    if pid not in people:
        continue
    for row in history or []:
        y = row["year"] or ""
        if y.isdigit() and int(y) < 2026 and row["cash_paid"] and signed <= int(y):
            cash[pid][y] = round(1e6 * row["cash_paid"])
data = dict(
    teams=teams,
    drafts=drafts,
    records=records,
    stats=stats,
    honors=honors,
    candidates=candidates,
    cash=cash,
    injuries=injuries,
)
print(sorted(records), len(teams), len(stats))
assert len(records) == 32 and len(teams) == 27 and len(stats) > 1200
(root / "history.gz").write_bytes(
    gzip.compress(json.dumps(data, separators=(",", ":")).encode(), mtime=0)
)
print(len(stats), len(candidates), len(cash))
