"""Cache the credited source photos for the offline cutout build."""

import sys, time, json, urllib.request, concurrent.futures
from pathlib import Path

root = Path(sys.argv[1])


def fetch(entry):
    pid, source = entry
    path = root / (pid + ".source")
    if path.exists():
        return
    try:
        time.sleep(0.32)
        req = urllib.request.Request(
            source["url"],
            headers={
                "User-Agent": "NFLMultiverse/1.0 (https://sethmitzel.com/nfl-multiverse/; public player cards)"
            },
        )
        with urllib.request.urlopen(req, timeout=12) as r:
            if r.headers.get_content_type() not in (
                "image/jpeg",
                "image/png",
                "image/webp",
            ):
                return
            b = r.read(8_000_000)
            if len(b) < 8_000_000:
                path.write_bytes(b)
    except Exception as e:
        print(pid, str(e)[:55])


with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    list(pool.map(fetch, json.loads((root / "sources.json").read_text()).items()))
print(len(list(root.glob("*.source"))), "images downloaded")
