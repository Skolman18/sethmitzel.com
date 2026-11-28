"""Refresh videos.json with every upload from Seth's YouTube channels.

Runs in GitHub Actions. For each channel it tries yt-dlp (full upload list)
and the channel RSS feed (latest 15, with dates). Any video still missing an
upload date gets looked up once with yt-dlp. Results are merged with what's
already saved (so the list never shrinks if a source fails) and sorted
newest upload first.

To add a channel: add a line to CHANNELS.
"""
import json, subprocess, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path

CHANNELS = [
    {"handle": "sethmitzelextras", "id": "UCi1H4XzKaDrfI5XUWz85c6A"},
    {"handle": "mitzelboys", "id": "UC19TnjLXUTLlQ8PpqN8AqEw"},
]
OUT = Path(__file__).resolve().parent.parent / "videos.json"


def iso(d):  # "20261127" -> "2026-11-27"
    return f"{d[:4]}-{d[4:6]}-{d[6:8]}" if d and len(d) == 8 and d.isdigit() else ""


def from_ytdlp(ch):
    out = subprocess.run(
        ["yt-dlp", "--flat-playlist", "--dump-json", "--no-warnings",
         "--extractor-args", "youtubetab:approximate_date",
         f"https://www.youtube.com/@{ch['handle']}/videos"],
        capture_output=True, text=True, timeout=600,
    )
    vids = []
    for line in out.stdout.splitlines():
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if d.get("id") and len(d["id"]) == 11:
            # The channel list only gives rough dates ("3 months ago"), so
            # these are marked approximate and never replace an exact date.
            date = iso(d.get("upload_date") or "")
            if not date and d.get("timestamp"):
                import datetime
                date = datetime.datetime.utcfromtimestamp(d["timestamp"]).strftime("%Y-%m-%d")
            vids.append({"id": d["id"], "title": d.get("title") or "",
                         "published": date, "approx": True})
    return vids


def from_rss(ch):
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={ch['id']}"
    with urllib.request.urlopen(url, timeout=30) as r:
        root = ET.fromstring(r.read())
    ns = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
    return [
        {"id": e.findtext("yt:videoId", namespaces=ns),
         "title": e.findtext("a:title", namespaces=ns) or "",
         "published": (e.findtext("a:published", namespaces=ns) or "")[:10]}
        for e in root.findall("a:entry", ns)
    ]


def fill_dates(ids):
    """Look up upload dates for videos we don't have a date for yet."""
    dates = {}
    for i in range(0, len(ids), 25):
        batch = ids[i:i + 25]
        out = subprocess.run(
            ["yt-dlp", "--skip-download", "--no-warnings", "--ignore-errors",
             "--print", "%(id)s %(upload_date)s"]
            + [f"https://www.youtube.com/watch?v={v}" for v in batch],
            capture_output=True, text=True, timeout=900,
        )
        if out.stderr:
            print(out.stderr[:500])
        for line in out.stdout.splitlines():
            parts = line.split()
            if len(parts) == 2 and iso(parts[1]):
                dates[parts[0]] = iso(parts[1])
    return dates


def main():
    existing = json.loads(OUT.read_text()) if OUT.exists() else []
    by_id = {v["id"]: v for v in existing}

    for ch in CHANNELS:
        for source in (from_ytdlp, from_rss):
            try:
                got = source(ch)
                print(f"{ch['handle']} / {source.__name__}: {len(got)} videos")
            except Exception as e:  # keep going with whatever worked
                print(f"{ch['handle']} / {source.__name__} failed: {e}")
                continue
            for v in got:
                if not v.get("id"):
                    continue
                old = by_id.get(v["id"], {})
                old_exact = old.get("published") and not old.get("approx")
                if old_exact or not v["published"]:
                    published, approx = old.get("published", ""), old.get("approx", False)
                else:
                    published, approx = v["published"], v.get("approx", False)
                by_id[v["id"]] = {
                    "id": v["id"],
                    "title": v["title"] or old.get("title", ""),
                    "published": published,
                    "channel": ch["handle"],
                }
                if approx:
                    by_id[v["id"]]["approx"] = True

    missing = [v for v in by_id if not by_id[v]["published"] or by_id[v].get("approx")]
    if missing:
        try:
            found = fill_dates(missing)
            print(f"looked up dates for {len(found)} of {len(missing)} videos")
            for vid, d in found.items():
                by_id[vid]["published"] = d
                by_id[vid].pop("approx", None)
        except Exception as e:
            print(f"date lookup failed: {e}")

    # newest upload first; anything still undated goes to the end
    merged = sorted(by_id.values(), key=lambda v: v["published"] or "0000", reverse=True)
    OUT.write_text(json.dumps(merged, indent=1, ensure_ascii=False) + "\n")
    print(f"saved {len(merged)} videos")


if __name__ == "__main__":
    main()
