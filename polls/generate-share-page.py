#!/usr/bin/env python3
"""Make a per-poll share page.

A static site can't put a different preview on one shared page per poll:
social crawlers read the HTML they fetch and never run the voter page's
JavaScript. So each poll gets its own small page, polls/share/<poll-id>.html,
whose Open Graph / Twitter tags ARE that poll (title + description). A browser
that opens the link is sent straight to the real poll by JavaScript; a
crawler that doesn't run JavaScript stays on this page and reads the tags.

Usage:
    python3 generate-share-page.py <poll-id> "<title>" ["<description>"]

It also adds the poll to share/index.json, the list the voter page checks
before using a share link. Then push both files to main and update vote.js's share links if needed
(they already point at polls/share/<poll-id>.html).
"""
import html
import json
import sys
from pathlib import Path

TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive, noimageindex">
<title>{title} — Seth Mitzel Polls</title>
<meta name="description" content="{desc}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="https://sethmitzel.com/polls/share/{poll_id}.html">
<meta property="og:image" content="https://sethmitzel.com/polls/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="https://sethmitzel.com/polls/og.png">
<link rel="icon" type="image/png" href="../../favicon.png">
<link rel="stylesheet" href="../../styles.css?v=58">
<link rel="stylesheet" href="../polls.css?v=5">
</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="../../"><img src="../../monogram.png" alt="" width="139" height="200"><b>SethMitzel<span>.com</span></b></a>
    <nav aria-label="Main"><a href="../">Polls</a></nav>
  </div>
</header>
<main class="pl">
  <div class="wrap pl-narrow">
    <section class="pl-card">
      <h1>{title}</h1>
      <p class="pl-meta">{desc}</p>
      <p><a class="pl-btn" href="../#poll={poll_id}">Take the poll</a></p>
      <p class="pl-fine">Taking you to the poll… if nothing happens, use the button above.</p>
    </section>
  </div>
</main>
<footer>
  <div class="wrap"><p>© 2026 Seth Mitzel</p></div>
</footer>
<script>window.location.replace('../#poll={poll_id}');</script>
</body>
</html>
"""


def main() -> None:
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(2)
    poll_id, title = sys.argv[1], sys.argv[2]
    desc = sys.argv[3] if len(sys.argv) > 3 else (
        "Take a short election poll. Vote once — anonymous, no account needed."
    )
    out = Path(__file__).parent / "share" / f"{poll_id}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(
        TEMPLATE.format(
            poll_id=html.escape(poll_id, quote=True),
            title=html.escape(title, quote=True),
            desc=html.escape(desc, quote=True),
        ),
        encoding="utf-8",
    )
    print(f"Wrote {out}")
    # The voter page reads this list to know which polls have a share page.
    index = out.parent / "index.json"
    ids = set(json.loads(index.read_text())) if index.exists() else set()
    ids.add(poll_id)
    index.write_text(json.dumps(sorted(ids), indent=1) + "\n", encoding="utf-8")
    print(f"Updated {index}")


if __name__ == "__main__":
    main()
