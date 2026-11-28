"""Refresh videos.json with every upload on the YouTube channel.

Runs in GitHub Actions. Tries yt-dlp first (full channel list), then the
channel RSS feed (latest 15) as a fallback. New videos are merged with the
ones already saved, so the list never shrinks just because one source failed.
"""
import json, subprocess, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path

CHANNEL_ID = "UCi1H4XzKaDrfI5XUWz85c6A"
CHANNEL_URL = "https://www.youtube.com/@sethmitzelextras/videos"
OUT = Path(__file__).resolve().parent.parent / "videos.json"


def from_ytdlp():
    out = subprocess.run(
        ["yt-dlp", "--flat-playlist", "--dump-json", "--no-warnings", CHANNEL_URL],
        capture_output=True, text=True, timeout=300,
    )
    vids = []
    for line in out.stdout.splitlines():
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if d.get("id") and len(d["id"]) == 11:
            vids.append({"id": d["id"], "title": d.get("title") or "", "published": ""})
    return vids


def from_rss():
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}"
    with urllib.request.urlopen(url, timeout=30) as r:
        root = ET.fromstring(r.read())
    ns = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
    return [
        {"id": e.findtext("yt:videoId", namespaces=ns),
         "title": e.findtext("a:title", namespaces=ns) or "",
         "published": (e.findtext("a:published", namespaces=ns) or "")[:10]}
        for e in root.findall("a:entry", ns)
    ]


def main():
    existing = json.loads(OUT.read_text()) if OUT.exists() else []
    found = []
    for source in (from_ytdlp, from_rss):
        try:
            got = source()
            print(f"{source.__name__}: {len(got)} videos")
            found += got
        except Exception as e:  # keep going with whatever worked
            print(f"{source.__name__} failed: {e}")

    by_id = {v["id"]: v for v in existing}
    # yt-dlp lists newest first; keep that order for new ones
    order = [v["id"] for v in found if v["id"]] + [v["id"] for v in existing]
    for v in found:
        if not v["id"]:
            continue
        old = by_id.get(v["id"], {})
        by_id[v["id"]] = {
            "id": v["id"],
            "title": v["title"] or old.get("title", ""),
            "published": v["published"] or old.get("published", ""),
        }
    seen, merged = set(), []
    for vid in order:
        if vid not in seen:
            seen.add(vid); merged.append(by_id[vid])
    # newest first when dates are known; undated ones keep yt-dlp order
    merged.sort(key=lambda v: v["published"] or "", reverse=True) if all(v["published"] for v in merged) else None
    OUT.write_text(json.dumps(merged, indent=1, ensure_ascii=False) + "\n")
    print(f"saved {len(merged)} videos")


if __name__ == "__main__":
    main()
