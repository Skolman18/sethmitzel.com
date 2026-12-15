"""Resolve free Commons lead images using roster name, birth date and sport."""

import datetime, html, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

out = Path(sys.argv[1])
out.mkdir(exist_ok=True)
players = json.loads(
    (Path(__file__).resolve().parents[2] / "nfl-multiverse/season.json").read_text()
)["players"]
cache = out / "sources.json"
found = json.loads(cache.read_text()) if cache.exists() else {}


def get(url):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "NFLMultiverse/1.0 (https://sethmitzel.com/nfl-multiverse/; public player card attribution)"
        },
    )
    with urllib.request.urlopen(req, timeout=18) as r:
        return r.read()


def query(host, fields, titles):
    params = dict(
        action="query", format="json", redirects=1, titles="|".join(titles), **fields
    )
    time.sleep(0.22)
    data = json.loads(
        get("https://" + host + "/w/api.php?" + urllib.parse.urlencode(params))
    )
    if "query" not in data:
        raise ValueError(str(data)[:140])
    return data["query"]


def key(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def plain(s):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", s)).split())


def rank(p):
    return (
        1000
        * (
            p["name"]
            in (
                "Kedon Slovis",
                "Joe Burrow",
                "Patrick Mahomes",
                "Justin Jefferson",
                "J.J. McCarthy",
                "Josh Allen",
                "Lamar Jackson",
                "Aaron Rodgers",
                "Saquon Barkley",
            )
        )
        + 200 * (p["pos"] == "QB")
        + 90 * (p["t"] == "MIN")
        + 60 * (p["pos"] in ["RB", "WR", "TE"])
        + 45 * (p["rank"] == 1)
        + p["ovr"]
        + min(1, int(p.get("snaps") or 0) / 900) * 40
    )


roster = sorted([p for p in players.values() if p.get("birth")], key=rank, reverse=True)


def resolve(batch, suffix):
    titles = [p["name"] + suffix for p in batch]
    result = query(
        "en.wikipedia.org",
        dict(
            prop="pageimages|extracts|pageprops",
            piprop="name",
            exintro=1,
            explaintext=1,
            exchars=400,
            exlimit=20,
        ),
        titles,
    )
    ids = {}
    for page in result["pages"].values():
        filename = page.get("pageprops", {}).get("page_image_free")
        if not filename or not re.search(r"\.(png|jpe?g|webp)$", filename, re.I):
            continue
        extract = page.get("extract", "")
        if not re.search(r"\b(?:NFL|football)\b", extract):
            continue
        for p in batch:
            if (
                datetime.date.fromisoformat(p["birth"]).strftime("%B %-d, %Y")
                not in extract
            ):
                continue
            if key(p["name"].split()[0]) not in key(page["title"]) and key(
                p["name"].split()[-1]
            ) not in key(page["title"]):
                continue
            ids[key(filename)] = (p, filename)
    if not ids:
        return
    images = query(
        "commons.wikimedia.org",
        dict(
            prop="imageinfo",
            iiprop="url|extmetadata",
            iiurlwidth=500,
            iiextmetadatafilter="Artist|LicenseShortName|LicenseUrl|Attribution|Restrictions",
        ),
        ["File:" + f for _, f in ids.values()],
    )
    for page in images["pages"].values():
        if not page.get("imageinfo"):
            continue
        ref = ids.get(key(page["title"].split(":", 1)[-1]))
        if not ref:
            continue
        p, filename = ref
        info = page["imageinfo"][0]
        props = {k: plain(v["value"]) for k, v in info.get("extmetadata", {}).items()}
        license = props.get("LicenseShortName", "")
        if not re.fullmatch(r"CC (BY|BY-SA) [1234]\.0|CC0|Public domain", license):
            continue
        credit = props.get("Attribution") or props.get("Artist", "")
        if not credit or len(credit) > 240:
            continue
        url = info.get("thumburl", info["url"]).split("?")[0]
        if not url.startswith(
            ("https://thumb.wikimedia.org/", "https://upload.wikimedia.org/")
        ):
            continue
        found[p["id"]] = dict(
            name=p["name"],
            license=license,
            credit=credit,
            file=filename,
            url=url,
            licenseUrl=props.get("LicenseUrl", ""),
        )


def flush():
    temp = cache.with_suffix(".tmp")
    temp.write_text(json.dumps(found, ensure_ascii=False))
    temp.replace(cache)


for suffix in ["", " (American football)", " (quarterback)"]:
    pending = [
        p
        for p in roster[: int(sys.argv[2])]
        if p["id"] not in found and (suffix != " (quarterback)" or p["pos"] == "QB")
    ]
    for i in range(0, len(pending), 20):
        try:
            resolve(pending[i : i + 20], suffix)
        except Exception as e:
            print("Skipped batch", i, e)
            time.sleep(2)
        flush()
        print(i, len(found), "matched", suffix)
