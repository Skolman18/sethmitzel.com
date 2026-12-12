"""One-off: save the bio text of college head coaches / coordinators with no career on file (bios/dump.json),
so their careers can be researched and entered by hand into coach-sources.json."""
import json, re, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import requests
from bs4 import BeautifulSoup
from bios import fetch, cfb_links, name_match, B
from cfb_sites import SITES

todo = json.loads((B / 'bios' / 'todo.json').read_text())
if '--nourl' in sys.argv:       # second pass: only the coaches the first pass found no bio link for
    prev = {(x['t'], x['n']) for x in json.loads((B / 'bios' / 'dump.json').read_text()) if not x['url']}
    todo = [x for x in todo if (x[0], x[2]) in prev]
from cfb_sites import PATHS
from urllib.parse import urljoin
def any_links(host, n):
    """Every link on the school's football staff pages whose path names the coach (other site layouts)."""
    parts = [p for p in re.sub(r'[^a-z ]', '', n.lower().replace('-', ' ')).split() if p not in ('jr', 'sr', 'ii', 'iii')]
    if len(parts) < 2:
        return []
    first, last = parts[0], parts[-1]
    found = []
    for path in PATHS + ['/staff-directory', '/sports/football/staff-directory', '/football/coaches', '/coaches']:
        h = fetch(S, f'https://{host}{path}')
        for href in re.findall(r'href="([^"#]+)"', h):
            low = href.lower()
            if first in low and last in low and not re.search(r'\.(jpg|png|pdf)|twitter|instagram|facebook|mailto', low):
                found.append(urljoin(f'https://{host}{path}', href))
        if found:
            break
    return list(dict.fromkeys(found))
S = requests.Session()
links_of, out = {}, []
for t, conf, n, title, r in todo:
    host = SITES.get(t)
    if t not in links_of:
        links_of[t] = cfb_links(S, host) if host else []
    links = links_of[t]
    slug = lambda l: l.rstrip('/').split('/')[-2] if re.search(r'/\d+/?$', l) else l.rstrip('/').split('/')[-1]
    url = next((l for l in links if name_match(n, slug(l))), None)
    if not url and host:
        cand = any_links(host, n)
        url = cand[0] if cand else None
    text = ''
    if url:
        h = fetch(S, url)
        (B / 'bios' / 'html').mkdir(parents=True, exist_ok=True)
        (B / 'bios' / 'html' / (re.sub(r'[^a-z0-9]+', '-', (t + ' ' + n).lower()) + '.html')).write_text(h)
        soup = BeautifulSoup(h, 'html.parser')
        for x in soup(['script', 'style', 'noscript', 'nav', 'header', 'footer', 'form', 'svg']):
            x.decompose()
        lines = [' '.join(l.split()) for l in (soup.body or soup).get_text('\n').split('\n')]
        lines = [l for l in lines if l]
        parts = []
        if 'Bio' in lines:                       # Sidearm: the bio sits between a "Bio" heading and the related videos/news
            i = lines.index('Bio') + 1
            for l in lines[i:]:
                if l in ('Related Videos', 'Related News', 'Related Content') or l.startswith('Skip Ad'):
                    break
                parts.append(l)
        if sum(map(len, parts)) < 300:
            parts = [l for l in dict.fromkeys(' '.join(p.get_text(' ', strip=True).split()) for p in soup.find_all(['p', 'li', 'tr']))
                     if len(l) > 50 and 'ad blocker' not in l and 'blocks ads' not in l]
        text = '\n'.join(parts)[:9000]
    out.append({'t': t, 'n': n, 'title': title, 'r': r, 'host': host, 'links': len(links), 'url': url, 'text': text})
    print(f'{t} | {n} | {len(links)} links | {url} | {len(text)} chars', flush=True)
(B / 'bios' / 'dump.json').write_text(json.dumps(out, indent=0, ensure_ascii=False))
