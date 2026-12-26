#!/usr/bin/env python3
"""Rebuild data.json from Google Sheets exports.

Usage: python3 refresh-data.py overall.json team.json
Each input is a Sheets API values response: {"values": [[...], ...]}.
overall.json = Overall!A1:G400, team.json = 'Team Rankings'!A1:J120
(school list is the helper column G). See README.md.
"""
import json, sys, datetime, collections

overall = json.load(open(sys.argv[1]))["values"][1:]
team = json.load(open(sys.argv[2]))["values"][1:]
schools = [r[6] for r in team if len(r) > 6 and r[6]]
players = []
for r in overall:
    r = r + [""] * (7 - len(r))
    players.append({"rk": int(r[0]), "name": r[1].strip(), "pos": r[2],
                    "posRk": r[3], "committed": r[4], "from": r[5],
                    "considering": r[6]})
data = {"generatedAt": datetime.date.today().isoformat(),
        "source": "Google Sheet: College Football Recruiting Database (Overall tab)",
        "scoring": "Each commit = 401 - overall rank; team score = sum of commit points.",
        "schools": schools, "players": players}
with open("data.json", "w") as f:
    json.dump(data, f, indent=1)
pts = collections.Counter()
for p in players:
    if p["committed"]:
        pts[p["committed"]] += 401 - p["rk"]
print(f"{len(players)} players, {len(schools)} schools, top: {pts.most_common(3)}")
