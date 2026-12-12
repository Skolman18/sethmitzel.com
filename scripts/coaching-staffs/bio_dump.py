"""One-off: save the bio text of college head coaches / coordinators with no career on file (bios/dump.json),
so their careers can be researched and entered by hand into coach-sources.json."""
import json, re, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import requests
from bs4 import BeautifulSoup
from bios import fetch, cfb_links, name_match, B
from cfb_sites import SITES

todo = json.loads((B / 'bios' / 'todo.json').read_text())
S = requests.Session()
links_of, out = {}, []
for t, conf, n, title, r in todo:
    host = SITES.get(t)
    if t not in links_of:
        links_of[t] = cfb_links(S, host) if host else []
    links = links_of[t]
    slug = lambda l: l.rstrip('/').split('/')[-2] if re.search(r'/\d+/?$', l) else l.rstrip('/').split('/')[-1]
    url = next((l for l in links if name_match(n, slug(l))), None)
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
