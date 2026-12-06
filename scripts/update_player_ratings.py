"""Build nfl-player-ratings.json: a rating for every player from his last three seasons (2024-2026).
Each stat is a blend of this season, past seasons and the league norm for his position, using weights that
best predicted how players finished seasons from 2007-2025 (rest-of-season backtest). Small samples lean on
track record; rookies lean on the position norm.
players: gsis_id -> [overall 50-99, position, [expected per-game: cmp, att, pass yds, pass td, int, sacked,
         carries, rush yds, rush td, rec, targets, rec yds, rec td, tackles, sacks, def int, pass defended]]"""
import csv, io, json, pathlib, urllib.request
from collections import defaultdict

REL = "https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_{}.csv"
OUT = pathlib.Path(__file__).resolve().parent.parent / "nfl-player-ratings.json"
NOW = 2026
COLS = ["completions", "attempts", "passing_yards", "passing_tds", "passing_interceptions", "sacks_suffered",
        "carries", "rushing_yards", "rushing_tds", "receptions", "targets", "receiving_yards", "receiving_tds",
        None, "def_sacks", "def_interceptions", "def_pass_defended"]
# weights (this season / past seasons / position norm) from the 2007-2025 backtest
W = {"usage": (0.8, 0.12, 0.08), "pass_eff": (0.45, 0.25, 0.30), "rush_eff": (0.5, 0.2, 0.3), "rec_eff": (0.55, 0.25, 0.2),
     "sack": (0.4, 0.3, 0.3), "tkl": (0.65, 0.2, 0.15), "ballhawk": (0.3, 0.3, 0.4)}


def pos_group(p):
    return {"QB": "QB", "RB": "RB", "FB": "RB", "WR": "WR", "TE": "TE"}.get(p, None)


def main():
    seasons = {}
    info = {}
    for y in (NOW - 2, NOW - 1, NOW):
        tot = defaultdict(lambda: [0.0] * 17); games = defaultdict(int)
        raw = urllib.request.urlopen(REL.format(y), timeout=300).read().decode("utf-8")
        for r in csv.DictReader(io.StringIO(raw)):
            if r["season_type"] != "REG":
                continue
            v = [float(r["def_tackles_solo"] or 0) + float(r["def_tackle_assists"] or 0) if c is None else float(r[c] or 0) for c in COLS]
            if not any(v):
                continue
            pid = r["player_id"]
            for i in range(17):
                tot[pid][i] += v[i]
            games[pid] += 1
            info[pid] = (r["position"] or r["position_group"], r["position_group"])
        seasons[y] = (tot, games)

    # position norms among regulars (per game), from all three seasons
    def norm(group_fn, qualify):
        acc = defaultdict(lambda: [0.0] * 17); n = defaultdict(int)
        for y, (tot, games) in seasons.items():
            for pid, t in tot.items():
                g = games[pid]
                grp = group_fn(pid)
                if grp and g >= 4 and qualify(grp, [x / g for x in t]):
                    for i in range(17):
                        acc[grp][i] += t[i]
                    n[grp] += g
        return {k: [x / n[k] for x in v] for k, v in acc.items()}

    def grp(pid):
        pos, pg = info.get(pid, ("", ""))
        return pos_group(pos) or {"DL": "DL", "LB": "LB", "DB": "DB"}.get(pg)
    QUAL = {"QB": lambda v: v[1] >= 15, "RB": lambda v: v[6] >= 6, "WR": lambda v: v[10] >= 3, "TE": lambda v: v[10] >= 2,
            "DL": lambda v: v[13] >= 1.5, "LB": lambda v: v[13] >= 3, "DB": lambda v: v[13] >= 2.5}
    NORM = norm(grp, lambda g, v: QUAL.get(g, lambda v: False)(v))

    out = {}
    tot26, g26 = seasons[NOW]
    for pid in set(tot26) | set(seasons[NOW - 1][0]):
        gp = grp(pid)
        if not gp or gp not in NORM:
            continue
        n0 = g26.get(pid, 0)
        r0 = [x / n0 for x in tot26[pid]] if n0 else [0.0] * 17
        # past seasons: last year counts fully, two years ago half
        pt = [0.0] * 17; pn = 0.0
        for y, wt in ((NOW - 1, 1.0), (NOW - 2, 0.5)):
            t, g = seasons[y]
            if g.get(pid):
                for i in range(17):
                    pt[i] += wt * t[pid][i]
                pn += wt * g[pid]
        rp = [x / pn for x in pt] if pn else [0.0] * 17
        nm = NORM[gp]

        # how much evidence each sample holds: games for usage/defense, opportunities for efficiency
        VOL = {"pass_eff": (1, 350), "rush_eff": (6, 160), "rec_eff": (10, 90)}
        def blend(kind, this, past, league):
            wa, wb, wl = W[kind]
            if kind in VOL:
                i, full = VOL[kind]
                wa *= min(1.0, tot26[pid][i] / full) if n0 else 0
                wb *= min(1.0, pt[i] / full)
            else:
                wa *= min(1.0, n0 / 12)
                wb *= min(1.0, pn / 12)
            if n0 == 0 and pn == 0:
                return league
            # whatever trust we can't place in this or past seasons goes to the norm
            rest = 1.0 - wa - wb
            if this is None: wa, rest = 0.0, rest + wa
            if past is None: wb, rest = 0.0, rest + wb
            return wa * (this or 0) + wb * (past or 0) + rest * league

        def rate(num, den, src):
            return src[num] / src[den] if src[den] > 0 else None
        e = [0.0] * 17
        # usage: how much he gets the ball / plays (this season mostly)
        for i in (1, 6, 10, 13):
            e[i] = blend("usage", r0[i] if n0 else None, rp[i] if pn else None, nm[i] if (n0 + pn) < 4 else (r0[i] if n0 else rp[i]))
        # efficiency per opportunity, regressed toward the position norm
        L = lambda a, b: nm[a] / nm[b] if nm[b] else 0
        cmp_r = blend("pass_eff", rate(0, 1, r0), rate(0, 1, rp), L(0, 1))
        ypa = blend("pass_eff", rate(2, 1, r0), rate(2, 1, rp), L(2, 1))
        tdr = blend("pass_eff", rate(3, 1, r0), rate(3, 1, rp), L(3, 1))
        intr = blend("pass_eff", rate(4, 1, r0), rate(4, 1, rp), L(4, 1))
        skr = blend("pass_eff", rate(5, 1, r0), rate(5, 1, rp), L(5, 1))
        ypc = blend("rush_eff", rate(7, 6, r0), rate(7, 6, rp), L(7, 6))
        rtdr = blend("rush_eff", rate(8, 6, r0), rate(8, 6, rp), L(8, 6))
        catch = blend("rec_eff", rate(9, 10, r0), rate(9, 10, rp), L(9, 10))
        ypt = blend("rec_eff", rate(11, 10, r0), rate(11, 10, rp), L(11, 10))
        wtdr = blend("rec_eff", rate(12, 10, r0), rate(12, 10, rp), L(12, 10))
        e[0], e[2], e[3], e[4], e[5] = e[1] * cmp_r, e[1] * ypa, e[1] * tdr, e[1] * intr, e[1] * skr
        e[7], e[8] = e[6] * ypc, e[6] * rtdr
        e[9], e[11], e[12] = e[10] * catch, e[10] * ypt, e[10] * wtdr
        e[14] = blend("sack", r0[14] if n0 else None, rp[14] if pn else None, nm[14])
        e[15] = blend("ballhawk", r0[15] if n0 else None, rp[15] if pn else None, nm[15])
        e[16] = blend("ballhawk", r0[16] if n0 else None, rp[16] if pn else None, nm[16])
        # overall rating 50-99 against regulars at his position
        score = {"QB": lambda: (ypa - L(2, 1)) * 9 + (tdr - intr - (L(3, 1) - L(4, 1))) * 220 + (cmp_r - L(0, 1)) * 40 + min(e[1], 35) / 35 * 4
                       + (e[7] - nm[7]) * 0.06 + (e[8] - nm[8]) * 7,          # running QBs: rushing yards and TDs count too
                 "RB": lambda: e[7] / max(nm[7], 1) * 6 + (ypc - L(7, 6)) * 4 + e[11] / 40,
                 "WR": lambda: e[11] / max(nm[11], 1) * 7 + (ypt - L(11, 10)) * 2,
                 "TE": lambda: e[11] / max(nm[11], 1) * 7 + (ypt - L(11, 10)) * 2,
                 "DL": lambda: e[14] / max(nm[14], 0.05) * 5 + e[13] / max(nm[13], 1),
                 "LB": lambda: e[13] / max(nm[13], 1) * 3 + e[14] / max(nm[14], 0.05) * 2.5 + e[16] * 2,
                 "DB": lambda: e[13] / max(nm[13], 1) * 2 + e[16] / max(nm[16], 0.05) * 3 + e[15] / max(nm[15], 0.01) * 2}[gp]()
        # role size: the bigger of this season's and his recent seasons' workload (so injured stars still count as starters)
        def role(v):
            return {"QB": v[1] + v[6], "RB": v[6] + v[10] * 0.5, "WR": v[10], "TE": v[10], "DL": v[13] + v[14] * 8,
                    "LB": v[13] + v[14] * 8, "DB": v[13] + v[16] * 3}[gp]
        size = max(role(e), role(rp) if pn >= 6 else 0, role(r0) if n0 >= 3 else 0)
        out[pid] = [score, gp, [round(x, 3) for x in e], n0, round(pn, 1), size]
    # overall rating: starters/regulars are ranked against each other on a 60-99 scale (only the very best
    # reach the 90s, like a video-game rating); backups and fringe players fall in 50-64
    STARTERS = {"QB": 66, "RB": 60, "WR": 110, "TE": 50, "DL": 110, "LB": 90, "DB": 150}
    USE = {"QB": 1, "RB": 6, "WR": 10, "TE": 10, "DL": 13, "LB": 13, "DB": 13}
    by = defaultdict(list)
    for pid, v in out.items():
        by[v[1]].append(pid)
    for g, pids in by.items():
        pids.sort(key=lambda p: -out[p][5])                     # biggest roles first
        reg, rest = pids[:STARTERS[g]], pids[STARTERS[g]:]
        reg.sort(key=lambda p: out[p][0])
        for i, p in enumerate(reg):
            q = i / max(1, len(reg) - 1)
            out[p][0] = int(round(60 + 39 * q ** 1.35))
        rest.sort(key=lambda p: out[p][0])
        for i, p in enumerate(rest):
            out[p][0] = int(round(50 + 14 * i / max(1, len(rest) - 1)))
    for v in out.values():
        del v[5]
    new = json.dumps({"season": NOW, "players": out}, separators=(",", ":"))
    if not OUT.exists() or OUT.read_text() != new:
        OUT.write_text(new)
        print("nfl-player-ratings.json updated:", len(out), "players")
    else:
        print("ratings: no change")


if __name__ == "__main__":
    main()
