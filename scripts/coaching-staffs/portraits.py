"""Discover headshots on official staff directories. Run from the site root."""
import datetime as dt
import hashlib
import ipaddress
import json
import re
import socket
import sys
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote, parse_qs
import requests
from bs4 import BeautifulSoup
from bios import NFL_SITES, norm
from cfb_sites import SITES, PATHS, UA

work = Path('.portrait-work')
bad = re.compile(r'placeholder|no[_ -]?(?:photo|image|headshot|pic)|default|logo|silhouette|blank\.|spacer|coming[_ -]?soon|\.svg\b', re.I)


def read(path):
    return json.loads(Path(path).read_text()) if Path(path).exists() else {}


def fetch(url, photo=False):
    for _ in range(4):
        p = urlsplit(url)
        if p.scheme != 'https' or not p.hostname or p.port not in (None, 443) or p.username:
            return
        if not all(ipaddress.ip_address(a[4][0]).is_global for a in socket.getaddrinfo(p.hostname, 443)):
            return
        with requests.get(url, headers={'User-Agent': UA['User-Agent']}, stream=True,
                          allow_redirects=False, timeout=10) as r:
            if r.is_redirect:
                url = urljoin(url, r.headers['location'])
                continue
            if not r.ok or photo and not r.headers.get('content-type', '').startswith('image/'):
                return
            data = bytearray()
            for piece in r.iter_content(65536):
                data.extend(piece)
                if len(data) > 10000000:
                    return
            return bytes(data)


def get(url, photo=False):
    try:
        return fetch(url, photo)
    except (requests.RequestException, ValueError, OSError):
        return None


def photo_url(img, base):
    if not img:
        return
    url = urljoin(base, img.get('data-src') or img.get('data-original') or img.get('src') or '')
    if not url.startswith('https://') or bad.search(unquote(url)):
        return
    parts = urlsplit(url)
    if parts.hostname == 'images.sidearmdev.com':
        url = parse_qs(parts.query).get('url', [url])[0]
    if parts.hostname == 'static.clubs.nfl.com':
        url = url.replace('t_lazy/', '').replace('t_person_squared_mobile/', 't_headshot_desktop_2x/')
    if url.startswith('https://'):
        return url


def discover(raw, base, names, profile=False):
    soup = BeautifulSoup(raw, 'html.parser', from_encoding='utf-8')
    links, pictures = {}, {}
    for a in soup.select('a[href]'):
        href = urljoin(base, a['href'])
        p = urlsplit(href)
        if p.hostname != urlsplit(base).hostname or p.scheme != 'https':
            continue
        match = re.search(r'/(?:coaches(?:-roster)?|staff|staff-directory|coach)/([^/]+)(?:/\d+)?/?$', p.path)
        if not match:
            continue
        slug = norm(re.sub(r'-\d+$', '', match[1]))
        who = names.get(slug)
        if not who:
            continue
        links[who] = href
        row = a.find_parent('tr')
        img = a.find('img') or (row.find('img') if row and len(row.select('img')) == 1 else None)
        source = photo_url(img, base)
        if source:
            pictures[who] = source
    for img in soup.select('img[alt]'):
        label = re.sub(r'\b(?:football|coach|headshot|photo|\d{4})\b', '', img['alt'], flags=re.I)
        who = names.get(norm(label))
        url = photo_url(img, base)
        if who and url:
            pictures.setdefault(who, url)
    if profile and len(names) == 1 and soup.title:
        slug, who = next(iter(names.items()))
        if norm(soup.title.get_text()).startswith(slug):
            tag = soup.select_one('meta[property="og:image"]')
            if tag:
                url = photo_url({'src': tag.get('content')}, base)
                if url and ('/images/' in unquote(url) or 'static.clubs.nfl.com/' in url):
                    pictures.setdefault(who, url)
    return links, pictures


def scan(group):
    team, jobs = group
    nfl = team.startswith('NFL:')
    host = ('www.' + NFL_SITES[team[4:]]) if nfl else SITES.get(team)
    names = {norm(j['name']): j['name'] for j in jobs}
    links, pics = {}, {}
    if host:
        paths = ['/team/coaches-roster/', '/team/coaches/'] if nfl else PATHS[:3]
        for path in paths:
            base = 'https://' + host + path
            raw = get(base)
            if not raw:
                continue
            a, b = discover(raw, base, names)
            links.update(a)
            pics.update(b)
            if len(pics) == len(names) or len(links) == len(names):
                break
    for job in jobs:
        n = job['name']
        profile = links.get(n) or job.get('bio')
        if n not in pics and profile:
            time.sleep(.35)
            raw = get(profile)
            if raw:
                _, found = discover(raw, profile, {norm(n): n}, True)
                pics.update(found)
        url = pics.get(n)
        if url:
            job['source'] = url
            job['page'] = profile or base
    return jobs


def download(job):
    dest = work / job['id']
    urls = [job.get('source'), job.get('cdn')]
    for url in filter(None, urls):
        if dest.exists() and dest.with_suffix('.txt').read_text() == url:
            return
        data = get(url, True)
        if data:
            dest.write_bytes(data)
            dest.with_suffix('.txt').write_text(url)
            return


def main():
    work.mkdir(exist_ok=True)
    d = read('coaching-staffs.json')
    links = read('coach-sources.json')['links']
    hist = read('coaching-history.json')
    legacy = read('photos/manifest.json')
    cdn = read('coaching-photos.json')['photos']
    index = read('photos/portraits.json')
    teams = {'NFL:'+t: a for t, a in d['nfl'].items()}
    teams.update({t['t']: t['s'] for t in d['cfb']})
    teams['Former'] = d['former']
    counts = Counter(n for t, rows in teams.items() if not t.startswith('NFL:') for n, *_ in rows)
    due, jobs = {}, []
    for team, rows in teams.items():
        for n, *_ in rows:
            key = team+'|'+n
            ident = hashlib.sha256(key.encode()).hexdigest()[:20]
            job = {'key': key, 'id': ident, 'name': n}
            jobs.append(job)
            nfl = team.startswith('NFL:')
            if nfl and n in cdn:
                job['cdn'] = cdn[n]
            if (n in legacy['extra']) != nfl and (nfl or counts[n] == 1):
                job['legacy'] = legacy['files'].get(n)
            have = key in index or job.get('legacy') or job.get('cdn')
            rotate = int(ident[:6], 16) % 4 == (dt.date.today().toordinal() // 7) % 4
            if have and not rotate and '--full' not in sys.argv:
                continue
            org = team
            if team == 'Former':
                car = sorted(hist['careers'].get(n, []), key=lambda x:x[2], reverse=True)
                org = next((k for k, a, b, _ in car if k in teams and a <= b), '')
                if not org:
                    continue
                if org.startswith('NFL:'):
                    slug = re.sub('[^a-z0-9]+', '-', n.lower().replace("'", '')).strip('-')
                    job['bio'] = 'https://www.'+NFL_SITES[org[4:]]+'/team/coaches-roster/'+slug
                else:
                    year = next(b for k,a,b,_ in car if k == org)
                    job['archive'] = min(year, dt.date.today().year-1)
            elif key in links:
                job['bio'] = links[key]
            due.setdefault(org, []).append(job)
    print('Scanning', len(due), 'staff sites', flush=True)
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(scan, due.items()))
        for j in jobs:
            if j.get('archive') and 'source' not in j:
                org = next(t for t, rows in due.items() if j in rows)
                if org in SITES:
                    base = 'https://'+SITES[org]+'/sports/football/roster/'+str(j['archive'])
                    raw = get(base)
                    if raw:
                        names = {norm(j['name']): j['name']}
                        a, b = discover(raw, base, names)
                        url = a.get(j['name'])
                        if url and not b:
                            bio = get(url)
                            if bio:
                                _, b = discover(bio, url, names, True)
                        if b:
                            j.update(source=b[j['name']], page=url or base)
        duplicates = Counter(j.get('source') for j in jobs)
        for j in jobs:
            if duplicates[j.get('source')] > 1:
                j.pop('source', None)
        (work/'jobs.json').write_text(json.dumps(jobs))
        todo = [j for j in jobs if j.get('source') or j.get('cdn') and j['key'] not in index]
        print('Fetching', len(todo), 'portraits', flush=True)
        list(pool.map(download, todo))


if __name__ == '__main__':
    main()
