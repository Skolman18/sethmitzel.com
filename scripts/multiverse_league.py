"""Free league data. Rebuild separately from the faster completed-week feed."""

import csv, datetime, json, os, re, statistics, sys, tempfile, urllib.request, math
from pathlib import Path
from collections import Counter, defaultdict
import duckdb

root = Path(__file__).resolve().parents[1]
out = root / "nfl-multiverse"
tmp = tempfile.TemporaryDirectory()
cache = Path(os.environ.get("NFL_CACHE", tmp.name))
nfl = "https://github.com/nflverse/nflverse-data/releases/download/"
college = "https://raw.githubusercontent.com/sportsdataverse/cfbfastR-data/main/"


def get(name, url=None):
    path = cache / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(url or nfl + name, path)
    return path


def rows(name):
    with get(
        name + ".csv",
        (
            "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
            if name == "games"
            else None
        ),
    ).open() as f:
        yield from csv.DictReader(f)


def dump(name, data):
    (out / name).write_text(json.dumps(data, separators=(",", ":"), allow_nan=False))


def query(table, cols):
    return duckdb.read_parquet(str(table)).project(cols).fetchall()


# Yearly figures in integer dollars. Retain void rows with unamortized bonus money.
deals = {}
for pid, team, active, signed, apy, guarantee, length, years in query(
    get("contracts/historical_contracts.parquet"),
    "gsis_id,team,is_active,year_signed,apy,guaranteed,years,season_history",
):
    if not pid or not active:
        continue
    ledger = {}
    for row in years or []:
        year = row["year"] or ""
        if not year.isdigit() or int(year) < 2026:
            continue
        cap, base, bonus, option, guar, cash = [
            round((row[k] or 0) * 1e6)
            for k in [
                "cap_number",
                "base_salary",
                "prorated_bonus",
                "option_bonus",
                "guaranteed_salary",
                "cash_paid",
            ]
        ]
        if cap or bonus + option:
            ledger[year] = [cap, base, bonus + option, guar, cash]
    if pid not in deals or signed >= deals[pid][1]:
        deals[pid] = [team, signed, apy, guarantee, ledger, length]
assert len(deals) > 1800
draft = list(rows("draft_picks/draft_picks"))
rates = []
for rnd in range(1, 8):
    cohort = [
        r for r in draft if 2005 <= int(r["season"]) <= 2017 and int(r["round"]) == rnd
    ]
    rates.append(
        [
            round(statistics.mean(int(r[key] or 0) >= minimum for r in cohort), 4)
            for key, minimum in [("seasons_started", 3), ("probowls", 1), ("games", 32)]
        ]
    )
rookie = {}
for r in draft:
    if r["season"] == "2026" and r["gsis_id"] in deals:
        deal = deals[r["gsis_id"]]
        if deal[1] == 2026 and deal[5] == 4:
            rookie[r["pick"]] = [deal[2], deal[3]]
assert len(rookie) > 210
# Exit denotes last observed participation, including unsigned players. Pool adjacent ages.
players = {
    r["gsis_id"]: r for r in rows("players/players") if r["birth_date"] and r["gsis_id"]
}
for p in players.values():
    if p["position_group"] == "SPEC":
        p["position_group"] = p["position"]
snaps = defaultdict(Counter)
for y in range(2012, 2026):
    for r in rows("snap_counts/snap_counts_new_" + str(y)):
        if r["game_type"] == "REG" and r["gsis_id"] in players:
            snaps[r["gsis_id"]][y] += sum(
                int(float(r[k] or 0))
                for k in ("offense_snaps", "defense_snaps", "st_snaps")
            )
positions = "QB RB WR TE OL DL LB DB K P LS".split()
observed = defaultdict(list)
for i, years in snaps.items():
    pos = players[i]["position_group"]
    if pos not in positions:
        continue
    for y, n in years.items():
        if n < 30 or y > 2023:
            continue
        age = y - int(players[i]["birth_date"][:4])
        # Relative workload next year among returners, winsorized to moderate small samples.
        change = (
            max(-0.6, min(0.6, (years[y + 1] - n) / (n + 250)))
            if years[y + 1]
            else None
        )
        observed[pos].append((age, max(years) == y, change))
curves = {}
for pos in positions:
    sample = observed[pos] or observed["OL"]
    curves[pos] = []
    for age in range(21, 42):
        pool = [a for a in sample if abs(a[0] - age) <= 1]
        if len(pool) < 12:
            pool = sorted(sample, key=lambda a: abs(a[0] - age))[:20]
        curves[pos].append(
            [
                round(statistics.mean(a[1] for a in pool), 4),
                round(
                    statistics.mean([a[2] for a in pool if a[2] != None] or [-0.25]), 4
                ),
            ]
        )
# First missed week per continuous report spell. Out reports undercount direct-to-IR injuries.
spells = defaultdict(list)
exposure = Counter()
for y in range(2018, 2026):
    for i, years in snaps.items():
        if years[y]:
            exposure[players[i]["position_group"]] += 17 if y >= 2021 else 16
    groups = defaultdict(dict)
    for r in rows("injuries/injuries_" + str(y)):
        if (
            r.get("season_type", r["game_type"]) == "REG"
            and r["report_status"] == "Out"
            and r["gsis_id"] in players
        ):
            groups[r["gsis_id"]][int(r["week"])] = (
                r["report_primary_injury"].split(";")[0] or "Undisclosed"
            )
    for i, weeks in groups.items():
        for w, injury in weeks.items():
            if w - 1 in weeks:
                continue
            n = 1
            while w + n in weeks:
                n += 1
            spells[players[i]["position_group"]].append((injury, n))
health = {}
for pos in positions:
    hist = Counter(spells[pos])
    health[pos] = [
        round(len(spells[pos]) / max(exposure[pos], 1), 5),
        [[k, n, c] for (k, n), c in hist.most_common(50)],
    ]
# Reference games determine three- and four-year rotations and the venues to flip.
games = {
    y: [
        [r["away_team"], r["home_team"]]
        for r in rows("games")
        if r["season"] == str(y) and r["game_type"] == "REG"
    ]
    for y in range(2023, 2027)
}
trades = list(rows("trades/trades"))
moves = [
    [
        int(r["pick_season"]),
        int(r["pick_round"]),
        r["gave"],
        r["received"],
        r["conditional"] == "1",
    ]
    for r in trades
    if r["pick_season"] >= "2027" and r["pick_round"]
]
tradeDate = trades[-1]["trade_date"]
# nflverse's trade file can trail the season. Wikipedia lists every traded
# pick by its original owner and final holder (CC BY-SA 4.0).
clubs = {
    "Arizona": "ARI", "Atlanta": "ATL", "Baltimore": "BAL", "Buffalo": "BUF",
    "Carolina": "CAR", "Chicago": "CHI", "Cincinnati": "CIN", "Cleveland": "CLE",
    "Dallas": "DAL", "Denver": "DEN", "Detroit": "DET", "Green Bay": "GB",
    "Houston": "HOU", "Indianapolis": "IND", "Jacksonville": "JAX",
    "Kansas City": "KC", "LA Chargers": "LAC", "LA Rams": "LA", "Las Vegas": "LV",
    "Miami": "MIA", "Minnesota": "MIN", "New England": "NE", "New Orleans": "NO",
    "NY Giants": "NYG", "NY Jets": "NYJ", "Philadelphia": "PHI",
    "Pittsburgh": "PIT", "San Francisco": "SF", "Seattle": "SEA",
    "Tampa Bay": "TB", "Tennessee": "TEN", "Washington": "WAS",
}
ordinals = "first second third fourth fifth sixth seventh".split()


def traded(year):
    url = "https://en.wikipedia.org/w/index.php?action=raw&title=%d_NFL_draft" % year
    request = urllib.request.Request(url, headers={"User-Agent": "nfl-multiverse/1.0"})
    with urllib.request.urlopen(request, timeout=30) as f:
        text = f.read().decode()
    found, n = [], 0
    for line in text.splitlines():
        if head := re.match(r"===\s*Round (\d)\s*===", line):
            n = int(head[1])
        elif line.startswith("=="):
            n = 0
        chain = re.match(r"\*\s*(?:\{\{[^}]*\}\})?\'\'\'([^\']+→[^\']+)\'\'\'", line)
        if not n or not chain:
            continue
        path = [
            clubs[re.sub(r"\(P?D\)|\.", "", x).strip()] for x in chain[1].split("→")
        ]
        maybe = "conditional " + ordinals[n - 1] + "-round" in line
        found.append([year, n, path[0], path[-1], maybe])
    return found


for year, least in ((2027, 40), (2028, 10)):
    try:
        found = traded(year)
        assert len(found) >= least, len(found)
        moves = [m for m in moves if m[0] != year] + found
        tradeDate = str(datetime.date.today())
    except Exception as e:
        print("Keeping nflverse trades for", year, repr(e), file=sys.stderr)
# Quinnen Williams trade: the Jets get the earlier of these two picks.
earlier = [[2027, 1, "DAL", "GB", "NYJ", "DAL"]]
staff = json.loads((root / "coaching-staffs.json").read_text())
coaches = [
    (s["t"], [p[:3] for p in s["s"] if p[2] in ("HC", "DC", "OC")])
    for s in staff["cfb"]
]
print(
    "contracts",
    len(deals),
    "rookie slots",
    len(rookie),
    "rounds",
    rates,
    "health",
    {p: v[0] for p, v in health.items()},
)
dump(
    "league.json",
    dict(
        deals=deals,
        rates=rates,
        scale=rookie,
        curves=curves,
        health=health,
        reference=games,
        moves=moves,
        earlier=earlier,
        tradeDate=tradeDate,
        former=staff["former"],
        collegeStaff=coaches,
    ),
)

# CFBD-derived exports via cfbfastR-data (CC BY 4.0). Aggregate play-linked production by athlete ID.
schools = {
    team
    for team, level in query(
        get(
            "college_teams.parquet",
            college + "team_info/parquet/cfb_team_info_2026.parquet",
        ),
        "school,classification",
    )
    if level == "fbs"
}
stats = get(
    "college_stats.parquet", college + "player_stats/parquet/player_stats_2026.parquet"
)
production = defaultdict(Counter)
for name, key in [
    ("rush", "yds"),
    ("reception", "yds"),
    ("completion", "yds"),
    ("sack", "stat"),
    ("interception", "stat"),
    ("pass_breakup", "stat"),
    ("touchdown", "stat"),
    ("field_goal_made", "stat"),
]:
    for i, total in duckdb.sql(
        f"select {name}_player_id,sum(try_cast({name}_{key} as int)) from '{stats}' where {name}_player_id is not null group by 1"
    ).fetchall():
        production[str(i)][name] = total or 0
board = []
seen = set()
for i, first, last, team, pos, yr, h, w in query(
    get("college.parquet", college + "rosters/parquet/cfb_rosters_2026.parquet"),
    "athlete_id,first_name,last_name,team,position,year,height,weight",
):
    if (
        not i
        or i in seen
        or team not in schools
        or yr not in range(1, 5)
        or pos in ("?", "ATH", None)
    ):
        continue
    seen.add(i)
    s = production[i]
    score = round(
        s["completion"] / 240
        + (s["rush"] + s["reception"]) / 85
        + s["sack"] * 1.7
        + 2 * s["interception"]
        + s["pass_breakup"] * 0.7
        + s["touchdown"] * 0.45
        + s["field_goal_made"] * 0.55,
        2,
    )
    board.append([i, first + " " + last, team, pos, yr, h, w, score])
assert len(board) > 10000
dump("prospects.json", sorted(board))
print("FBS", len(board), "scored", sum(bool(r[-1]) for r in board))
