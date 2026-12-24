"""Add real 2027 draft rankings to prospects.json. Run after multiverse_league.py.

Rankings and declaration tags come from Drafttek's public big board, which is
credited and linked in the draft room. The last good copy is kept in
draft-2027.json, so a failed download never loses the class.
"""

import datetime, html, json, re, sys, unicodedata, urllib.request
from collections import defaultdict
from pathlib import Path

out = Path(__file__).resolve().parents[1] / "nfl-multiverse"
saved = out / "draft-2027.json"
url = "https://www.drafttek.com/2027-NFL-Draft-Big-Board/Top-NFL-Draft-Prospects-2027-Page-%d.asp"
# Draft-eligible players publicly reported as returning to school for 2027.
# Reviewed December 24, 2026. A later declaration on the board overrides this.
returning = {
    "Dante Moore": "Oregon",
    "LaNorris Sellers": "South Carolina",
    "Devon Dampier": "Utah",
    "Julian Sayin": "Ohio State",
    "Nico Iamaleava": "UCLA",
    "Demond Williams Jr.": "Washington",
    "Griffin Wilde": "Northwestern",
    "DJ Vonnahme": "Iowa",
    "Cam Buffington": "Iowa",
    "Bryce Hawthorne": "Iowa",
    "Tony Diaz": "Iowa",
    "Henry Tabansi": "UCF",
    "Alex McLaughlin": "Washington",
    "J'Koby Williams": "Texas Tech",
    "Cameron Dickey": "Texas Tech",
}
schools = {
    "Miami (FL)": "Miami",
    "Pitt": "Pittsburgh",
    "Cal": "California",
    "UMass": "Massachusetts",
    "USF": "South Florida",
}
roles = {
    "EDGE": "DE",
    "DL5T": "DE",
    "DL3T": "DT",
    "DL1T": "DT",
    "CBN": "CB",
    "S": "FS",
    "OT": "T",
    "OG": "G",
    "OC": "C",
    "WRS": "WR",
    "PK": "K",
}
groups = {
    **dict.fromkeys("DE DT NT EDGE".split(), "DL"),
    **dict.fromkeys("T G C OT".split(), "OL"),
    **dict.fromkeys("CB FS SS S".split(), "DB"),
    **dict.fromkeys("ILB OLB".split(), "LB"),
    "PK": "K",
    "FB": "RB",
}


def key(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return re.sub("[^a-z]", "", re.sub(r"\b(jr|sr|ii|iii|iv|v)\b\.?", "", s))


def cells(page):
    for tr in re.findall(r"(?is)<tr\b.*?</tr>", page):
        yield [
            html.unescape(re.sub(r"<[^>]+>", "", x)).strip()
            for x in re.findall(r"(?is)<t[dh]\b.*?</t[dh]>", tr)
        ]


def fetch():
    """Rank, name, college, position, height, weight, class, tracker tag."""
    board = []
    date = None
    for n in range(1, 5):
        r = urllib.request.Request(url % n, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(r, timeout=30) as f:
            page = f.read().decode("utf-8", "replace")
        date = date or re.search(r"([A-Z][a-z]+ \d{1,2}, 20\d\d)", page)[1]
        for c in cells(page):
            if len(c) == 9 and c[0].isdigit():
                board.append([int(c[0]), *c[2:]])
    ranks = [b[0] for b in board]
    if len(board) < 500 or ranks != list(range(1, len(board) + 1)):
        raise ValueError("Unexpected board layout: %d rows" % len(board))
    date = datetime.datetime.strptime(date, "%B %d, %Y").date().isoformat()
    return dict(asOf=date, players=board)


def status(cls, tag):
    if tag == "UC":
        return "Declared"
    if tag in ("SR", "SH", "AM", "HU", "TR", "OTH"):
        return "All-star invite"
    return "Final year" if cls == "RSR" else "Undecided"


# The order stops changing once the real draft begins.
data = None
if datetime.date.today() < datetime.date(2027, 4, 29):
    try:
        data = fetch()
        saved.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
    except Exception as e:
        print("Keeping the saved draft board:", e, file=sys.stderr)
data = data or json.loads(saved.read_text())

pool = [
    p[:8]
    for p in json.loads((out / "prospects.json").read_text())
    if not p[0].startswith("x-")
]
names, rosters = defaultdict(list), defaultdict(list)
for p in pool:
    names[key(p[1])].append(p)
    rosters[key(p[2])].append(p)
group = lambda pos: groups.get(pos, pos)


def find(name, college, role=None):
    college = schools.get(college, college)
    same = names[key(name)]
    hits = [p for p in same if key(p[2]) == key(college)]
    if not hits and college == "Transfer":
        hits = same
    if not hits and role:
        # Nicknames: one player on the roster with that surname and position.
        last = key(name.split(" ", 1)[1])
        hits = [
            p
            for p in rosters[key(college)]
            if key(p[1].split(" ", 1)[1]) == last
            and group(p[3]) == group(role)
            and p[1][0] == name[0]
        ]
    if len(hits) > 1 and role:
        hits = [p for p in hits if group(p[3]) == group(role)]
    return hits[0] if len(hits) == 1 else None


used, extra = set(), []
for rank, name, college, pos, height, weight, cls, tag in data["players"]:
    role = roles.get(pos, pos)
    p = find(name, college, role)
    if not p or p[0] in used:
        # Mostly FCS players, who are outside the FBS roster feed.
        feet = re.match(r"(\d)'\s*(\d+)", height)
        p = [
            "x-" + re.sub("[^a-z]+", "-", name.lower()).strip("-"),
            name,
            schools.get(college, college),
            group(role),
            4 if cls in ("SR", "RSR") else 3,
            int(feet[1]) * 12 + int(feet[2]) if feet else 74,
            int(weight) if weight.isdigit() else 220,
            0,
        ]
        extra.append(p)
    used.add(p[0])
    p[1] = name
    stays = returning.get(name) == college and tag != "UC"
    p += [0, "Returning", role] if stays else [rank, status(cls, tag), role]
for name, college in returning.items():
    p = find(name, college)
    if not p:
        print("Returning player not on a roster:", name, file=sys.stderr)
    elif len(p) == 8:
        p += [0, "Returning", ""]
ranked = [p for p in pool + extra if len(p) > 8 and p[8]]
assert len(ranked) > 480 and min(p[8] for p in ranked) == 1
(out / "prospects.json").write_text(
    json.dumps(sorted(pool + extra), separators=(",", ":"), ensure_ascii=False)
)
print(data["asOf"], len(ranked), "ranked,", len(extra), "added")
