"""Build AP All-Pro and Pro Bowl years (2005-2025) for player profiles.

    python3 scripts/multiverse_honors.py /path/to/cache

Reads English Wikipedia's yearly All-Pro and Pro Bowl pages (CC BY-SA 4.0) into the
cache, then matches names to players who were in the league that season. The totals
are compared with the draft-file counts, which cover drafted players only.
"""

import collections, gzip, json, re, sys, time, unicodedata
import urllib.error, urllib.parse, urllib.request
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "nfl-multiverse"
cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
years = range(2005, 2026)
# Wikipedia name to roster name.
alias = {
    "patricksurtainii": "Pat Surtain II",
    "tariqwoolen": "Riq Woolen",
    "justinmadubuike": "Nnamdi Madubuike",
}
# Byron Young (linebacker) shares his name with a defensive tackle.
fixed = {"Byron Young (linebacker)": "00-0039137"}
# Alternates who turned the invitation down: Joe Flacco and Tyrod Taylor.
declined = {("00-0026158", 2014), ("00-0028118", 2016)}


def page(title, name):
    file = cache / (name + ".json")
    if not file.exists():
        query = dict(
            action="parse", page=title, prop="wikitext", format="json", redirects=1
        )
        request = urllib.request.Request(
            "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(query),
            headers={"User-Agent": "NFLMultiverse/1.0 (static data build)"},
        )
        for attempt in range(6):
            try:
                file.write_bytes(urllib.request.urlopen(request, timeout=30).read())
                break
            except urllib.error.HTTPError as e:
                if e.code != 429 or attempt == 5:
                    raise
                wait = int(e.headers.get("retry-after") or 1)
                time.sleep(max(wait, 10 * 2**attempt))
        time.sleep(8)
    text = json.loads(file.read_text())["parse"]["wikitext"]["*"]
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    return re.sub(r"<ref[^>/]*>.*?</ref>|<ref[^>]*/>", "", text, flags=re.S)


def plain(s):
    return re.sub(r"\s*\([^)]*\)", "", s)


def key(s):
    s = unicodedata.normalize("NFD", plain(s)).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z ]", "", s.lower().replace("-", " "))
    return s


def loose(s):
    return re.sub(r"\b(jr|sr|ii|iii|iv|v)\b", "", key(s)).replace(" ", "")


people = json.load(open(root / "season.json"))["players"]
history = json.load(gzip.open(root / "history.gz"))
seasons = {i: {r[0] for r in history["stats"].get(i, [])} for i in people}
index = collections.defaultdict(list)
for i, p in people.items():
    index[loose(p["name"])].append(i)


def find(names, year):
    for name in names:
        if name in fixed:
            return fixed[name]
        name = alias.get(key(name).replace(" ", ""), name)
        ids = [i for i in index.get(loose(name), []) if year in seasons[i]]
        if len(ids) > 1:
            ids = [i for i in ids if people[i]["name"] == plain(name)]
        if len(ids) == 1:
            return ids[0]


link = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]")
found = [collections.defaultdict(set) for _ in range(3)]
for y in years:
    for entry in re.split(r"<br ?/?>|\n\|(?!-)|\|\|", page(f"{y} All-Pro Team", f"ap{y}")):
        votes = " ".join(re.findall(r"\(([^()]*AP[^()]*)\)", entry))
        if not votes:
            continue
        m = link.search(entry)
        if m and "," not in entry[: m.start()]:
            names = [x for x in m.groups() if x]
        else:
            names = [re.sub(r"['{|]|align=center", "", entry.split(",")[0]).strip()]
        i = find(names, y)
        if i and re.search(r"\bAP\b(?!-?\s?2)", votes):
            found[0][i].add(y)
        if i and re.search(r"\bAP-?\s?2", votes):
            found[1][i].add(y)
    title = f"{y + 1} Pro Bowl" + (" Games" if y >= 2022 else "")
    parts = re.split(r"^(==[^=].*?==)\s*$", page(title, f"pb{y}"), flags=re.M)
    text = "".join(
        body
        for head, body in zip(parts[1::2], parts[2::2])
        if re.search(r"roster|team|conference|AFC|NFC|selected", head, re.I)
        and not re.search(r"number of selec|summary|box|coach", head, re.I)
    )
    assert text, title
    text = re.sub(
        r"\{\{\s*NFL ?player\s*\|[^|{}]*\|\s*([^|{}\[\]]+?)\s*(?=[|}])",
        r"[[\1]]",
        text,
        flags=re.I,
    )
    for m in link.finditer(text):
        i = find([x for x in m.groups() if x], y)
        if i and (i, y) not in declined:
            found[2][i].add(y)

data = {
    i: [sorted(book.get(i, ())) for book in found]
    for i in sorted(set().union(*found))
}
for n, title in ((0, "First-team All-Pro"), (2, "Pro Bowl")):
    same = 0
    for i, p in people.items():
        official = history["honors"].get(i)
        if not p.get("pick") or min(seasons[i] or [0]) < 2005:
            continue
        count = (official or [0, 0])[n // 2]
        listed = data.get(i, [[]] * 3)[n]
        if count == len(listed):
            same += bool(count)
        else:
            print("differs", title, p["name"], count, listed)
    print(title, same, "drafted players match")
(root / "honors.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
print(len(data), "players with honors")
