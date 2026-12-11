"""Generates the Congress Tracker HTML pages from one shared template (header, nav, footer).

Run after editing:  python scripts/build_congress_pages.py
The page content itself is rendered in the browser by congress.js / congress-explore.js.
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
VER = '20261210'
SEAL = re.search(r'<svg class="ct-seal".*?</svg>', (ROOT / 'congress-bill.html').read_text()
                 if (ROOT / 'congress-bill.html').exists() else '', re.S)
SEAL = SEAL.group(0) if SEAL else ''

NAV = [('home', 'congress.html', 'Home'), ('bills', 'congress-bills.html', 'Bills'), ('votes', 'congress-votes.html', 'Votes'),
       ('members', 'congress-members.html', 'Members'), ('topics', 'congress-topics.html', 'Topics'),
       ('compare', 'congress-compare.html', 'Compare'), ('money', 'congress-money.html', 'Follow the money'),
       ('data', 'congress-data.html', 'About the data')]

HEAD = '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <!-- Keep this site out of Google and other search engines. -->
  <meta name="robots" content="noindex, nofollow, noarchive, noimageindex">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Seth Mitzel">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="https://sethmitzel.com/shot-congress.png">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Merriweather:ital,wght@0,400;0,700;0,900;1,400&family=Source+Sans+3:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="icon" type="image/svg+xml" href="congress-favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="favicon.png">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="stylesheet" href="congress.css?v={ver}">
{extra_head}</head>
<body class="ct-page" data-page="{key}">
<a class="ct-skip" href="#ct-main">Skip to main content</a>
<div class="ct-util">
  <div class="ct-wrap ct-util-in">
    <span>A civic project of <a href="./">SethMitzel.com</a> · Not affiliated with any government entity</span>
    <nav aria-label="Site"><a href="./#tools">Tools</a><a href="./blog.html">Blog</a><a href="./about.html">About</a></nav>
  </div>
</div>
<header class="ct-mast">
  <div class="ct-wrap ct-mast-in">
    <a class="ct-brand" href="./congress.html">
      {seal}
      <span><b>Congress Tracker</b><small>Every vote in Congress, in plain English</small></span>
    </a>
    <div class="ct-session">
      <b id="ct-congress">119th Congress</b><span id="ct-years">2025–2026</span>
      <label class="ct-sr" for="ct-cong-pick">Choose a Congress</label>
      <select id="ct-cong-pick" class="ct-cong-pick" hidden></select>
    </div>
  </div>
</header>
<nav class="ct-nav" aria-label="Congress Tracker">
  <div class="ct-wrap ct-nav-in">
{nav}
  </div>
</nav>
<div id="ct-sync" class="ct-sync" role="status" hidden></div>
<main id="ct-main">
{body}
</main>
<footer class="ct-foot">
  <div class="ct-wrap">
    <div class="ct-foot-cols">
      <div class="ct-foot-about">
        <b>Congress Tracker</b>
        <p>Every bill the House or Senate votes on, with what it does, what it could cost, and how each member voted. Built only from official public records and updated every morning.</p>
      </div>
      <div><h2>Explore</h2><a href="./congress-bills.html">Bills</a><a href="./congress-votes.html">Roll call votes</a><a href="./congress-members.html">Members &amp; ZIP lookup</a><a href="./congress-topics.html">Topics</a><a href="./congress-compare.html">Compare bills</a><a href="./congress-money.html">Follow the money</a></div>
      <div><h2>Sources</h2><a href="https://www.congress.gov/" target="_blank" rel="noopener">Congress.gov</a><a href="https://www.govinfo.gov/" target="_blank" rel="noopener">GovInfo (GPO)</a><a href="https://clerk.house.gov/Votes" target="_blank" rel="noopener">Clerk of the House</a><a href="https://www.senate.gov/legislative/votes_new.htm" target="_blank" rel="noopener">U.S. Senate votes</a><a href="https://www.cbo.gov/cost-estimates" target="_blank" rel="noopener">CBO cost estimates</a></div>
      <div><h2>About</h2><a href="./congress-data.html">About the data</a><a href="./congress-data.html#corrections">Report an error</a><a href="./">SethMitzel.com</a></div>
    </div>
    <p class="ct-foot-legal">© 2026 Seth Mitzel · Congress Tracker is an independent civic project and is not affiliated with Congress or any government entity. <span id="ct-foot-sync"></span></p>
  </div>
</footer>
<script src="congress.js?v={ver}"></script>
{extra_js}<script>CT.boot('{key}');</script>
</body>
</html>
'''


def band(h1, lede='', crumb=None, extra=''):
    c = (f'<ol class="ct-crumbs" aria-label="Breadcrumb"><li><a href="./congress.html">Congress Tracker</a></li>'
         f'<li aria-current="page">{crumb}</li></ol>') if crumb else ''
    return (f'  <section class="ct-band"><div class="ct-wrap">{c}<h1>{h1}</h1>'
            + (f'<p class="ct-lede">{lede}</p>' if lede else '') + f'{extra}</div></section>\n')


SEARCH = ('<form class="ct-search" action="congress-bills.html" method="get" role="search">'
          '<label class="ct-sr" for="ct-q">Search bills</label>'
          '<input id="ct-q" name="q" type="search" placeholder="Bill number, name, topic or sponsor (e.g. H.R. 1, border, farm)" autocomplete="off">'
          '<button class="ct-btn" type="submit">Search</button></form>')

PAGES = {
    'home': ('congress.html', 'Congress Tracker — Every vote in Congress, in plain English',
             'Every bill Congress votes on, explained in plain English with official summaries, cost estimates and the vote by party.',
             '  <section class="ct-band ct-hero"><div class="ct-wrap"><h1>Every vote in Congress, in plain English</h1>'
             '<p class="ct-lede">Look up any bill to see what it does, what it could cost, where it stands, and how every member voted. '
             'Everything comes from official public records, and every claim links to its source.</p>'
             + SEARCH + '<div class="ct-suggest" id="ct-suggest"></div></div></section>\n'
             '  <div class="ct-wrap" id="ct-root"><div class="ct-loading">Loading…</div></div>\n', False),
    'bills': ('congress-bills.html', 'Bills — Congress Tracker', 'Search and filter every bill that got a floor vote.',
              band('Bills', 'Every bill and resolution that got a recorded floor vote, with its official summary and the vote by party.',
                   'Bills', SEARCH.replace('action="congress-bills.html" method="get" ', 'id="ct-search" ')
                   + '<div class="ct-suggest" id="ct-suggest"></div>')
              + '  <div class="ct-wrap" id="ct-root"><div class="ct-loading">Loading bills…</div></div>\n', False),
    'bill': ('congress-bill.html', 'Bill — Congress Tracker', 'A bill in plain English: what it does, what it costs, and how Congress voted.',
             '  <div id="ct-root"><section class="ct-band"><div class="ct-wrap"><h1>Loading…</h1></div></section></div>\n', False),
    'votes': ('congress-votes.html', 'Roll call votes — Congress Tracker', 'Every recorded House and Senate vote with the party breakdown.',
              band('Roll call votes', 'Every recorded vote in the House and Senate — on bills, amendments, nominations and procedure — with how each party voted.', 'Votes')
              + '  <div class="ct-wrap" id="ct-root"><div class="ct-loading">Loading votes…</div></div>\n', True),
    'vote': ('congress-vote.html', 'Roll call vote — Congress Tracker', 'How every member voted.',
             '  <div id="ct-root"><section class="ct-band"><div class="ct-wrap"><h1>Loading…</h1></div></section></div>\n', True),
    'members': ('congress-members.html', 'Members & your representatives — Congress Tracker',
                'Find your representatives by ZIP code and see every member\'s voting record.',
                band('Members of Congress', 'Find your representatives by ZIP code, or look up any member\'s voting record.', 'Members')
                + '  <div class="ct-wrap" id="ct-root"><div class="ct-loading">Loading members…</div></div>\n', True),
    'member': ('congress-member.html', 'Member — Congress Tracker', 'A member\'s voting record.',
               '  <div id="ct-root"><section class="ct-band"><div class="ct-wrap"><h1>Loading…</h1></div></section></div>\n', True),
    'topics': ('congress-topics.html', 'Topics — Congress Tracker', 'Bills by topic.',
               band('Topics', 'Browse bills by the official policy area and subject terms the Congressional Research Service assigns to each bill.', 'Topics')
               + '  <div class="ct-wrap" id="ct-root"><div class="ct-loading">Loading topics…</div></div>\n', True),
    'compare': ('congress-compare.html', 'Compare bills — Congress Tracker', 'Compare bills side by side.',
                band('Compare bills', 'Put up to three bills side by side: purpose, key points, cost estimates, sponsors, support and votes.', 'Compare')
                + '  <div class="ct-wrap" id="ct-root"><div class="ct-loading">Loading…</div></div>\n', True),
    'money': ('congress-money.html', 'Follow the money — Congress Tracker', 'Official cost estimates and spending bills.',
              band('Follow the money', 'Official Congressional Budget Office cost estimates, spending bills, budget plans and tax legislation — linked to the original analysis.', 'Follow the money')
              + '  <div class="ct-wrap" id="ct-root"><div class="ct-loading">Loading…</div></div>\n', True),
    'data': ('congress-data.html', 'About the data — Congress Tracker', 'Where the data comes from, how it updates, and how errors are fixed.',
             band('About the data', 'Where every number on this site comes from, how often it updates, what is and is not written by AI, and how to report a mistake.', 'About the data')
             + '  <div class="ct-wrap" id="ct-root"><div class="ct-loading">Loading…</div></div>\n', True),
}


def main():
    for key, (fname, title, desc, body, explore) in PAGES.items():
        if key == 'home':
            continue  # congress.html is the hand-kept classic list page (Seth prefers it); don't overwrite it
        parent = {'bill': 'bills', 'vote': 'votes', 'member': 'members'}.get(key, key)
        cur = ' aria-current="page"'
        nav = '\n'.join(f'    <a href="./{href}"{cur if k == parent else ""}>{label}</a>' for k, href, label in NAV)
        extra_head = ''
        if key == 'home':
            # old links (congress.html?status=…) were the bill list — send them to the new bills page
            extra_head = ('<script>(function(){var q=location.search;if(/[?&](q|status|chamber|topic|type|sort|rules)=/.test(q))'
                          'location.replace("congress-bills.html"+q+location.hash);})();</script>\n')
        html = HEAD.format(title=title, desc=desc, ver=VER, key=key, seal=SEAL, nav=nav, body=body,
                           extra_head=extra_head,
                           extra_js=f'<script src="congress-explore.js?v={VER}"></script>\n' if explore else '')
        (ROOT / fname).write_text(html)
        print('wrote', fname)


if __name__ == '__main__':
    main()
