"""Refresh the Coaching Staff Builder data, then rebuild coaching-staffs.json and coaching-history.json.

Runs in GitHub Actions (.github/workflows/update-coaching.yml). Every step is defensive: if a source
can't be read or looks wrong, the files already in the repo are kept for that team.

1. NFL staffs: each team's official coaches page -> nfl/<TEAM>.txt ("Name | Title" per line).
2. FBS: head coach and coordinators from each school's Wikipedia season article infobox -> cfb/raw/<School>.txt
   (assistants are kept). overrides.json holds coaching-carousel moves Wikipedia hasn't caught up on yet.
3. Coaching careers (for "Suggested coaches"): every coach's Wikipedia infobox -> coaching-history.json.
   A coach only gets a career if a Wikipedia article for him is found AND it names his current team,
   so two coaches who share a name aren't mixed up.
4. build.py -> coaching-staffs.json
A run log goes to last-run.txt.
"""
import datetime as dt
import json
import pathlib
import re
import sys
import time

import requests
from bs4 import BeautifulSoup

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parents[1]
LOG = []
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'}
WIKI_UA = {'User-Agent': 'SethMitzelCoachingStaffBuilder/1.0 (https://sethmitzel.com; github.com/Skolman18/sethmitzel.com) python-requests'}
S = requests.Session()


def log(*a):
    line = ' '.join(str(x) for x in a)
    print(line, flush=True)
    LOG.append(line)


# ---------------------------------------------------------------- NFL official coaches pages
SITES = {
    'ARI': 'azcardinals.com', 'ATL': 'atlantafalcons.com', 'BAL': 'baltimoreravens.com', 'BUF': 'buffalobills.com',
    'CAR': 'panthers.com', 'CHI': 'chicagobears.com', 'CIN': 'bengals.com', 'CLE': 'clevelandbrowns.com',
    'DAL': 'dallascowboys.com', 'DEN': 'denverbroncos.com', 'DET': 'detroitlions.com', 'GB': 'packers.com',
    'HOU': 'houstontexans.com', 'IND': 'colts.com', 'JAX': 'jaguars.com', 'KC': 'chiefs.com',
    'LAC': 'chargers.com', 'LAR': 'therams.com', 'LV': 'raiders.com', 'MIA': 'miamidolphins.com',
    'MIN': 'vikings.com', 'NE': 'patriots.com', 'NO': 'neworleanssaints.com', 'NYG': 'giants.com',
    'NYJ': 'newyorkjets.com', 'PHI': 'philadelphiaeagles.com', 'PIT': 'steelers.com', 'SEA': 'seahawks.com',
    'SF': '49ers.com', 'TB': 'buccaneers.com', 'TEN': 'tennesseetitans.com', 'WAS': 'commanders.com',
}
# Front-office/support titles left out of the coach bank (same rule used when the files were first made).
SKIP_TITLE = re.compile(r'nutrition|sports medicine|vice president|performance science|performance analy|player development|coaching operations|'
                        r'family services|administration|research|engineer|liaison|security|video|equipment|athletic train|'
                        r'reconditioning|performance therap|football information|team relationships|special projects', re.I)


TITLE_WORD = re.compile(r'coach|coordinator|assistant|quality|linebacker|receiver|quarterback|line|backs|ends|teams|safeties|secondary|strength|director|analyst|fellow|chief|game|senior|offens|defens|special|nickel|corner', re.I)


def norm(s):
    return re.sub(r'[^a-z]', '', s.lower())


def scrape_nfl(team, host):
    for path in ('/team/coaches-roster/', '/team/coaches/'):
        try:
            r = S.get(f'https://www.{host}{path}', headers=UA, timeout=30)
        except Exception as e:
            log(f'  {team}: {path} failed {e!r}'); continue
        if r.status_code != 200:
            log(f'  {team}: {path} HTTP {r.status_code}'); continue
        rows = parse_nfl(r.text, path)
        if rows:
            return rows
        log(f'  {team}: {path} parsed 0 rows (len {len(r.text)})')
    return []


def parse_nfl(html, path):
    soup = BeautifulSoup(html, 'html.parser')
    links = [a for a in soup.find_all('a', href=True) if re.search(r'/team/coaches(?:-roster)?/[a-z0-9-]+/?$', a['href'].split('?')[0])]
    rows, seen = [], set()
    for a in links:
        slug = a['href'].split('?')[0].rstrip('/').split('/')[-1]
        if slug in seen or slug in ('coaches-roster', 'coaches'):
            continue
        # climb to the smallest box around this coach that holds no other coach's link
        box = a
        while box.parent is not None:
            others = [x for x in box.parent.find_all('a', href=True) if x is not a and re.search(r'/team/coaches(?:-roster)?/[a-z0-9-]+/?$', x['href'].split('?')[0]) and x['href'].split('?')[0].rstrip('/').split('/')[-1] != slug]
            if others:
                break
            box = box.parent
            if box.name in ('body', 'html'):
                break
        texts = [t.strip() for t in box.stripped_strings if t.strip()]
        texts = [t for t in texts if not re.fullmatch(r'(biography|bio|read more|view bio|more)', t, re.I) and len(t) < 90]
        key = norm(slug)
        name = next((t for t in texts if norm(t) == key or (len(norm(t)) > 4 and norm(t) in key) or (len(key) > 4 and key in norm(t) and len(t.split()) <= 4)), None)
        if not name:   # slug didn't match (e.g. "frank-smith-2"): take the first string that looks like a person's name
            last = set(w for w in slug.split('-') if len(w) > 2 and not w.isdigit())
            name = next((t for t in texts if set(norm(w) for w in t.split()) & last and re.fullmatch(r"[A-Z][A-Za-z.'\-]+(?: [A-Z][A-Za-z.'\-]+){1,3}(?: (?:Jr\.|Sr\.|II|III|IV))?", t) and not TITLE_WORD.search(t)), None)
        if not name:
            continue
        rest = [t for t in texts if t != name and not re.fullmatch(r'[\d\s#]+', t)]
        title = rest[0] if rest else ''
        if not title or len(title) > 80 or re.search(r'\bnav\b|menu|tickets|shop', title, re.I):
            continue
        seen.add(slug)
        rows.append((name, title))
    return rows


def nfl_changes():
    f = HERE / 'nfl-changes.json'
    return json.loads(f.read_text()) if f.exists() else {'fired': [], 'titles': {}}


def apply_changes(team, rows, ch):
    """Take fired coaches off the staff and apply title fixes (interim coordinators and such)."""
    fired = {x['n'] for x in ch.get('fired', []) if x['team'] == team}
    fix = ch.get('titles', {}).get(team, {})
    return [(n, fix.get(n, t)) for n, t in rows if n not in fired]


def note_departure(team, n, t, departed):
    """A coach who left a staff goes to the Former bank (build.py drops him again once he's on another staff)."""
    departed[:] = [d for d in departed if not (d['n'] == n and d['team'] == team)]
    departed.append({'n': n, 'team': team, 't': t, 'when': dt.date.today().isoformat()})


def update_nfl():
    changed = 0
    ch = nfl_changes()
    dep_f = HERE / 'departed.json'
    departed = json.loads(dep_f.read_text()) if dep_f.exists() else []
    fired_all = {(x['n'], x['team']) for x in ch.get('fired', [])}
    for team, host in SITES.items():
        f = HERE / 'nfl' / f'{team}.txt'
        rows = scrape_nfl(team, host)
        rows = [(n, t) for n, t in rows if not SKIP_TITLE.search(t)]
        has_hc = any(re.fullmatch(r'head coach', t.strip(), re.I) for _, t in rows)
        old = f.read_text() if f.exists() else ''
        old_n = len([l for l in old.splitlines() if '|' in l])
        if len(rows) < max(15, int(old_n * 0.85)) or not has_hc:
            log(f'NFL {team}: kept old file (found {len(rows)} coaches vs {old_n} before, head coach {"yes" if has_hc else "no"})')
            # still apply hand-kept firings and title fixes to the old file
            old_rows = [tuple(x.strip() for x in l.split('|', 1)) for l in old.splitlines() if '|' in l]
            fixed = apply_changes(team, old_rows, ch)
            new = ''.join(f'{n} | {t}\n' for n, t in fixed)
            if new != old:
                f.write_text(new); changed += 1
                log(f'NFL {team}: applied hand-kept changes')
            continue
        rows = apply_changes(team, rows, ch)
        # A head coach or coordinator the page didn't show is kept unless someone new now has that job,
        # so a page-layout hiccup can't quietly drop a coordinator.
        def top_role(t):
            t = t.lower()
            return 'HC' if t.strip() == 'head coach' else 'OC' if re.search(r'(?<!assistant )offensive coordinator', t) else \
                'DC' if re.search(r'(?<!assistant )defensive coordinator', t) else 'ST' if re.search(r'(?<!assistant )special teams coordinator', t) else None
        new_names = {n for n, _ in rows}
        new_roles = {top_role(t) for _, t in rows}
        for l in old.splitlines():
            if '|' not in l:
                continue
            n, t = [x.strip() for x in l.split('|', 1)]
            if n in new_names or (n, team) in fired_all:
                continue
            r = top_role(t)
            if r and r not in new_roles:
                rows.insert(0, (n, t)); log(f'  {team}: kept {n} ({t}); not found on the page')
            else:
                log(f'  {team}: {n} ({t}) is no longer listed; moved to the Former bank')
                note_departure(team, n, t, departed)
        new = ''.join(f'{n} | {re.sub(r"\s*/\s*", "/", t)}\n' for n, t in rows)
        if new != old:
            f.write_text(new); changed += 1
            log(f'NFL {team}: updated ({len(rows)} coaches)')
        time.sleep(0.5)
    dep_f.write_text(json.dumps(departed, indent=1, ensure_ascii=False) + '\n')
    log(f'NFL: {changed} teams changed')


# ---------------------------------------------------------------- Wikipedia helpers
API = 'https://en.wikipedia.org/w/api.php'


def wiki_pages(titles):
    """title -> (final title, wikitext) for existing pages, following redirects."""
    out = {}
    for i in range(0, len(titles), 20):
        chunk = titles[i:i + 20]
        for attempt in range(3):
            try:
                r = S.post(API, data={'action': 'query', 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main',
                                      'titles': '|'.join(chunk), 'redirects': 1, 'format': 'json', 'formatversion': 2, 'maxlag': 5},
                           headers=WIKI_UA, timeout=60)
                d = r.json()
                if 'error' in d:
                    raise ValueError(d['error'].get('code'))
                break
            except Exception as e:
                log(f'  wiki retry {attempt}: HTTP {getattr(r, "status_code", "?")} {e!r} {getattr(r, "text", "")[:120]!r}'); time.sleep(4 * (attempt + 1))
        else:
            continue
        q = d.get('query', {})
        back = {}
        for m in q.get('normalized', []) + q.get('redirects', []):
            back[m['to']] = back.get(m['from'], m['from'])
        for p in q.get('pages', []):
            if p.get('missing') or not p.get('revisions'):
                continue
            src = p['title']
            orig = src
            while orig in back:
                orig = back[orig]
            out[orig] = (p['title'], p['revisions'][0]['slots']['main']['content'])
        time.sleep(1.5)
    return out


def infobox(text):
    """The first {{Infobox ...}} block as text (balanced braces)."""
    i = text.find('{{Infobox')
    if i < 0:
        i = text.find('{{infobox')
    if i < 0:
        return ''
    depth, j = 0, i
    while j < len(text) - 1:
        if text[j:j + 2] == '{{':
            depth += 1; j += 2; continue
        if text[j:j + 2] == '}}':
            depth -= 1; j += 2
            if depth == 0:
                return text[i:j]
            continue
        j += 1
    return text[i:]


def params(box):
    """param name -> raw value (top-level only)."""
    out, cur = {}, None
    depth = 0
    for line in box.split('\n')[1:]:
        m = re.match(r'^\s*\|\s*([A-Za-z0-9_ ]+?)\s*=(.*)$', line) if depth == 0 else None
        if m:
            cur = m.group(1).strip().lower().replace(' ', '_')
            out[cur] = m.group(2)
        elif cur:
            out[cur] += '\n' + line
        depth += line.count('{{') - line.count('}}')
        depth = max(depth, 0)
    return out


def plain(v):
    v = re.sub(r'<ref[^>]*/>', '', v)
    v = re.sub(r'<ref[^>]*>.*?</ref>', '', v, flags=re.S)
    v = re.sub(r'<!--.*?-->', '', v, flags=re.S)
    v = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', v)
    v = re.sub(r'\{\{(?:nowrap|nobr)\|([^{}]*)\}\}', r'\1', v)
    v = re.sub(r'\{\{[^{}]*\}\}', '', v)
    v = re.sub(r"'''?", '', v)
    return v.strip()


def names_in(v):
    """People named in an infobox value. Someone marked as gone ("first ten games", "fired") is dropped;
    an interim keeps an "(interim)" tag."""
    v = re.sub(r'<br\s*/?>', '\n', v, flags=re.I)
    v = plain(v)
    out = []
    # split on separators that are NOT inside parentheses
    parts, depth, cur = [], 0, ''
    for ch in v + '\n':
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth = max(0, depth - 1)
        if depth == 0 and ch in '\n;&':
            parts.append(cur); cur = ''
        else:
            cur += ch
    for part in parts:
        notes = ' '.join(re.findall(r'\(([^()]*)\)', part)).lower()
        name = re.sub(r'\([^()]*\)', '', part).strip(' ,*')
        if re.search(r'first|until|through week|fired|resigned|dismissed|left|games? \d|weeks? \d|former', notes):
            continue
        if not name or len(name.split()) > 5 or re.search(r'\d', name):
            continue
        out.append(name + (' (interim)' if 'interim' in notes else ''))
    return out


# ---------------------------------------------------------------- FBS head coaches + coordinators
FIELDS = {'HC': ['head_coach', 'coach'], 'OC': ['off_coach', 'cooff_coach1', 'cooff_coach2', 'cooff_coach3'],
          'DC': ['def_coach', 'codef_coach1', 'codef_coach2', 'codef_coach3'], 'ST': ['st_coach', 'sp_coach', 'special_teams_coach', 'stc']}


def season_year():
    t = dt.date.today()
    return t.year if t.month >= 3 else t.year - 1


def read_raw(f):
    head, rest = {}, []
    for l in f.read_text().splitlines():
        m = re.match(r'^(HC|OC|DC|ST):\s*(.*)$', l)
        if m:
            head[m.group(1)] = m.group(2).strip()
        elif l.strip():
            rest.append(l)
    return head, rest


def update_cfb():
    teams = [l.split('|')[0] for l in (HERE / 'cfb' / 'teams.txt').read_text().splitlines()]
    ov = json.loads((HERE / 'overrides.json').read_text())
    yr = season_year()
    titles = [f'{yr} {t} football team' for t in teams] + [f'{yr - 1} {t} football team' for t in teams]
    pages = wiki_pages(titles)
    heads = {}
    for t in teams:
        page = pages.get(f'{yr} {t} football team') or pages.get(f'{yr - 1} {t} football team')
        if not page:
            log(f'FBS {t}: no season article'); continue
        p = params(infobox(page[1]))
        got = {}
        for k, keys in FIELDS.items():
            ppl = []
            for kk in keys:
                if kk in p:
                    ppl += names_in(p[kk])
            if ppl:
                got[k] = ' & '.join(dict.fromkeys(ppl))
        heads[t] = got
    # anyone who is a head coach somewhere can't also be listed as another school's coordinator
    current_hc = set()
    for t in teams:
        h, _ = read_raw(HERE / 'cfb' / 'raw' / f'{t}.txt')
        hc = heads.get(t, {}).get('HC') or h.get('HC', '')
        o = ov.get(t, {}).get('HC')
        if o and (not hc or hc in o.get('replaces', [])):
            hc = o['name']
        current_hc.add(re.sub(r'\s*\(interim\)', '', hc))
    changed = 0
    for t in teams:
        f = HERE / 'cfb' / 'raw' / f'{t}.txt'
        head, rest = read_raw(f)
        new = dict(head)
        for k, v in heads.get(t, {}).items():
            if k != 'HC':
                v = ' & '.join(x for x in v.split(' & ') if x not in current_hc or x == new.get('HC'))
                if not v:
                    continue
            new[k] = v
        for k, o in ov.get(t, {}).items():   # carousel moves Wikipedia hasn't caught up on
            if not new.get(k) or new.get(k) in o.get('replaces', []) or new.get(k) == o['name']:
                new[k] = o['name']
            else:
                log(f'FBS {t}: override for {k} ({o["name"]}) skipped; Wikipedia now says {new.get(k)}')
        if new != head:
            if new.get('HC') != head.get('HC'):
                log(f'FBS {t}: head coach {head.get("HC")} -> {new.get("HC")}')
            f.write_text('\n'.join(f'{k}: {new.get(k) or "-"}' for k in ('HC', 'OC', 'DC', 'ST')) + '\n' + '\n'.join(rest) + ('\n' if rest else ''))
            changed += 1
    log(f'FBS: {changed} schools changed')


# ---------------------------------------------------------------- careers for Suggested coaches
NFL_NAMES = {
    'ARI': ['Arizona Cardinals', 'Phoenix Cardinals', 'St. Louis Cardinals (football)'], 'ATL': ['Atlanta Falcons'],
    'BAL': ['Baltimore Ravens'], 'BUF': ['Buffalo Bills'], 'CAR': ['Carolina Panthers'], 'CHI': ['Chicago Bears'],
    'CIN': ['Cincinnati Bengals'], 'CLE': ['Cleveland Browns'], 'DAL': ['Dallas Cowboys'], 'DEN': ['Denver Broncos'],
    'DET': ['Detroit Lions'], 'GB': ['Green Bay Packers'], 'HOU': ['Houston Texans'], 'IND': ['Indianapolis Colts', 'Baltimore Colts'],
    'JAX': ['Jacksonville Jaguars'], 'KC': ['Kansas City Chiefs'], 'LV': ['Las Vegas Raiders', 'Oakland Raiders', 'Los Angeles Raiders'],
    'LAC': ['Los Angeles Chargers', 'San Diego Chargers'], 'LA': ['Los Angeles Rams', 'St. Louis Rams'], 'MIA': ['Miami Dolphins'],
    'MIN': ['Minnesota Vikings'], 'NE': ['New England Patriots'], 'NO': ['New Orleans Saints'], 'NYG': ['New York Giants'],
    'NYJ': ['New York Jets'], 'PHI': ['Philadelphia Eagles'], 'PIT': ['Pittsburgh Steelers'], 'SF': ['San Francisco 49ers'],
    'SEA': ['Seattle Seahawks'], 'TB': ['Tampa Bay Buccaneers'], 'TEN': ['Tennessee Titans', 'Tennessee Oilers', 'Houston Oilers'],
    'WAS': ['Washington Commanders', 'Washington Redskins', 'Washington Football Team'],
}
NFL_KEY = {n.lower(): a for a, ns in NFL_NAMES.items() for n in ns}


def team_key(target):
    t = target.split('#')[0].strip()
    t = re.sub(r'^\d{4}(–\d{2,4})?\s+', '', t)          # "2019 Ohio State Buckeyes football team"
    t = re.sub(r'\s+(season|football team|football)$', '', t)
    t = re.sub(r'\s+(season|football team|football)$', '', t)
    t = re.sub(r'\s*\(.*?\)$', '', t)
    low = t.lower()
    if low in NFL_KEY:
        return 'NFL:' + NFL_KEY[low]
    for k, a in NFL_KEY.items():
        if low.endswith(k):
            return 'NFL:' + a
    return t


YEAR = r'(\d{4})'


def years(s):
    """(start, end) from things like '({{nfly|1992}}{{snd}}{{nfly|1997}})', '2008–2015', '2016–present', '2019'."""
    s = re.sub(r'\{\{\s*(?:snd|ndash|spaced ndash|spnd|–)\s*\}\}|&ndash;|&mdash;', '–', s, flags=re.I)
    s = re.sub(r'\{\{\s*[A-Za-z]+y\s*\|\s*(\d{4})\s*\|\s*(\d{4})[^}]*\}\}', r'\1–\2', s)   # {{nfly|1992|1998}}
    s = re.sub(r'\{\{\s*[A-Za-z]+y\s*\|\s*(\d{4})[^}]*\}\}', r'\1', s)      # {{nfly|1992}}, {{cfby|2008}}, {{afly|...}}
    s = re.sub(r'\{\{\s*(?:year|nfl year|cfb year)\s*\|\s*(\d{4})[^}]*\}\}', r'\1', s, flags=re.I)
    s = plain(s)
    s = re.sub(r'\(([^()]*[A-Za-z][^()]*)\)', lambda m: '' if not re.search(r'\d{4}', m.group(1)) else m.group(0), s)
    now = dt.date.today().year
    ys = [int(y) for y in re.findall(r'(?<!\d)(1[89]\d\d|20\d\d)(?!\d)', s)]
    m2 = re.search(r'(1[89]\d\d|20\d\d)\s*[–—-]\s*(\d{2})(?!\d)', s)   # 2019–21
    if m2:
        ys.append(int(m2.group(1)[:2] + m2.group(2)))
    if not ys:
        return None
    end = now if re.search(r'present|current', s, re.I) else max(ys)
    return min(ys), end


def coach_params(text):
    """The infobox params that hold a coaching career, plus a display-name -> link map for unlinked mentions."""
    p = params(infobox(text))
    keep = {k: v for k, v in p.items() if re.search(r'coach', k) and not re.search(r'record|title|team$|current', k)}
    alias = {}
    for tgt, disp in re.findall(r'\[\[([^|\]#]+)(?:\|([^\]]+))?\]\]', text[:60000]):
        if disp and re.search(r'football|season|Bills|Bears|Chiefs|Packers', tgt):
            alias.setdefault(disp.strip(), tgt.strip())
    return keep, alias


ABBR = [(r'\bHC\b', 'Head coach'), (r'\bAHC\b', 'Assistant head coach'), (r'\bOC\b', 'Offensive coordinator'), (r'\bDC\b', 'Defensive coordinator'),
        (r'\bSTC?\b', 'Special teams coordinator'), (r'\bco-OC\b', 'Co-offensive coordinator'), (r'\bco-DC\b', 'Co-defensive coordinator'),
        (r'\bGA\b', 'Graduate assistant'), (r'\bDQC\b', 'Defensive quality control'), (r'\bOQC\b', 'Offensive quality control'), (r'\bQC\b', 'Quality control'),
        (r'\bDA\b', 'Defensive assistant'), (r'\bOA\b', 'Offensive assistant'), (r'\bPGC\b', 'Passing game coordinator'), (r'\bRGC\b', 'Run game coordinator'),
        (r'\bQB\b', 'Quarterbacks'), (r'\bRB\b', 'Running backs'), (r'\bWR\b', 'Wide receivers'), (r'\bTE\b', 'Tight ends'), (r'\bOL\b', 'Offensive line'),
        (r'\bDL\b', 'Defensive line'), (r'\bLB\b', 'Linebackers'), (r'\bOLB\b', 'Outside linebackers'), (r'\bILB\b', 'Inside linebackers'),
        (r'\bDB\b', 'Defensive backs'), (r'\bCB\b', 'Cornerbacks'), (r'\bS\b', 'Safeties'), (r'\bDE\b', 'Defensive ends'), (r'\bDT\b', 'Defensive tackles'),
        (r'\bST\b', 'Special teams'), (r'\basst\.?', 'assistant'), (r'\badmin\.?', 'administrative')]
JOB_WORDS = re.compile(r'coach|coordinator|assistant|graduate|analyst|quality control', re.I)


def role_text(r):
    """'/>Wide receivers coach' -> 'Wide receivers coach'; 'DQC' -> 'Defensive quality control'."""
    r = plain(re.sub(r'^\s*/?>', '', r or '')).strip(' ,;:/')
    r = re.sub(r'^\s*/?>', '', r).strip()
    r = re.sub(r'[{}]+', '', r).strip(' ,;:/')
    r = re.sub(r'\s*efn\|.*$', '', r).strip()                   # footnote templates

    for pat, full in ABBR:
        r = re.sub(pat, full, r)
    r = re.sub(r'\s+', ' ', r).strip()
    r = {'G.A.': 'Graduate assistant', 'Line': 'Line coach'}.get(r, r)
    if re.fullmatch(r'[A-Z.]{1,5}|[A-Z][a-z]?|[–—-]', r):    # leftovers after expanding: a state code ("TX"), a stray initial
        return ''
    r = r[:1].upper() + r[1:].lower()                        # 'Assistant Offensive line' -> 'Assistant offensive line'
    r = re.sub(r'\b(nfl|qb|ii|iii)\b', lambda m: m.group(1).upper(), r)
    return r[:70]


def career(p, alias):
    """[[teamKey, start, end, role], ...] coaching stops only."""
    out, seen = [], {}
    def resolve(tv):
        """The team a line is about: first non-job wiki link, else a team named in plain text."""
        for tgt, disp in re.findall(r'\[\[([^|\]#]+)(?:\|([^\]]+))?\]\]', tv):
            if not JOB_WORDS.search(tgt):
                seen[(disp or tgt).strip()] = tgt.strip()
                return tgt.strip()
        name = re.split(r'\s*\(', plain(tv).lstrip('* '))[0].strip()
        if not name or JOB_WORDS.search(name):
            return None
        if name.lower() in NFL_KEY:
            return name
        return seen.get(name) or alias.get(name)
    keys = sorted((int(m.group(1)), k) for k in p for m in [re.fullmatch(r'coach_years(\d+)', k)] if m)
    for i, k in keys:                            # college coach infobox: coach_yearsN + coach_teamN
        tv = p.get(f'coach_team{i}')
        if not tv:
            continue
        y = years(p[k]); tgt = resolve(tv)
        if y and tgt:
            note = re.search(r'\(([^)]*)\)\s*$', plain(tv))
            # Wikipedia's college-coach box marks assistant jobs in parentheses; an unmarked job is a head coaching job
            rl = role_text(note.group(1)) if note else ('' if re.search(r'high school|\bHS\b|academy|baseball|basketball', tgt + tv, re.I) else 'Head coach')
            out.append([team_key(tgt), y[0], y[1], rl])
    if out:
        return out
    for k, v in p.items():                       # NFL biography style lists under past_coaching
        if not re.search(r'coach', k) or re.search(r'years|team\d', k):
            continue
        v = re.sub(r'\{\{\s*(?:ubl|unbulleted list|plainlist|flatlist)\s*\|', '', v, flags=re.I)   # list templates wrap some lines
        lines = v.split('\n')
        for li, line in enumerate(lines):
            if not line.lstrip().startswith('*') or line.lstrip().startswith('**'):
                continue
            subs = []                             # "** Quarterbacks coach (1997–1998)" lines under this team
            for nxt in lines[li + 1:]:
                if not nxt.lstrip().startswith('**'):
                    break
                subs.append(nxt.lstrip().lstrip('*'))
            if subs:
                line = line + ''.join('<br />' + x for x in subs)
            parts = re.split(r'<br\s*/?>', line)
            head = parts[0]
            tgt = resolve(head)
            y = years(head) or years(line)
            if not (tgt and y) or JOB_WORDS.search(tgt):
                continue
            roles = [x for x in parts[1:] if plain(x).strip()]
            dated = [(years(x), x) for x in roles]
            if len(roles) > 1 and all(d for d, _ in dated):     # "Tight ends coach (1992–1996)" / "Quarterbacks coach (1997–1998)"
                for d, x in dated:
                    out.append([team_key(tgt), d[0], d[1], role_text(re.sub(r'\(.*?\)', '', x))])
            else:
                rl = ' / '.join(role_text(re.sub(r'\((?:[^)]*\d{4}[^)]*)\)', '', x)) for x in roles) if roles else ''
                if not rl:
                    note = [n for n in re.findall(r'\(([^)]*)\)', plain(head)) if not re.search(r'\d{4}', n)]
                    rl = role_text(note[-1]) if note else ''
                out.append([team_key(tgt), y[0], y[1], rl])
    return out


NICKS = [{'mike', 'michael', 'mickey'}, {'bill', 'billy', 'william', 'will', 'willie'}, {'bob', 'bobby', 'robert', 'rob', 'robbie', 'bert'},
         {'jim', 'jimmy', 'james', 'jamie'}, {'tom', 'tommy', 'thomas'}, {'dan', 'danny', 'daniel'}, {'joe', 'joey', 'joseph'},
         {'chris', 'christopher'}, {'matt', 'matthew'}, {'steve', 'stephen', 'steven'}, {'rick', 'ricky', 'richard', 'rich', 'dick'},
         {'jeff', 'jeffrey', 'geoff'}, {'greg', 'gregory'}, {'ron', 'ronnie', 'ronald'}, {'don', 'donnie', 'donald'}, {'tony', 'anthony'},
         {'nick', 'nicholas'}, {'ben', 'benjamin'}, {'sam', 'samuel', 'sammy'}, {'pat', 'patrick'}, {'zach', 'zack', 'zachary'},
         {'jon', 'jonathan', 'john', 'johnny', 'jack'}, {'ed', 'eddie', 'edward', 'ted', 'teddy'}, {'larry', 'lawrence'},
         {'andy', 'andrew', 'drew'}, {'al', 'alan', 'allen', 'albert'}, {'ken', 'kenny', 'kenneth'}, {'jerry', 'gerald'},
         {'charlie', 'charles', 'chuck'}, {'fred', 'freddie', 'frederick'}, {'tim', 'timothy'}, {'ray', 'raymond'},
         {'dave', 'david'}, {'doug', 'douglas'}, {'frank', 'francis'}, {'hank', 'henry'}, {'kev', 'kevin'}, {'jake', 'jacob'}, {'nate', 'nathan', 'nathaniel'}, {'bubba', 'ray', 'raymond'}]


def same_person(n, title, car, former, year, cur=()):
    """Is this Wikipedia article really about the coach on the staff, not someone else with the same name?"""
    strip = lambda s: re.sub(r'\b(jr|sr|ii|iii|iv)\b\.?', '', re.sub(r'\s*\(.*?\)\s*$', '', s), flags=re.I).strip()
    a, b = strip(n).lower().split(), strip(title).lower().split()
    if not a or not b or re.sub(r'[^a-z]', '', a[-1]) != re.sub(r'[^a-z]', '', b[-1]):
        return False                     # a redirect to a different surname
    fa, fb = re.sub(r'[^a-z]', '', a[0]), re.sub(r'[^a-z]', '', b[0])
    if fa != fb and not fa.startswith(fb) and not fb.startswith(fa) and not any(fa in g and fb in g for g in NICKS):
        return False                     # "Jesse Madden" -> John Madden
    if former or any(c[0] in cur for c in car):
        return True                      # his article already lists the team he's on now
    ends = [c[2] or c[1] for c in car if c[1]]
    starts = [c[1] for c in car if c[1]]
    if not ends:
        return True
    if max(ends) < year - 6:
        return False                     # his career stops long ago, but he's on a staff now: a namesake (Pete Carmichael Sr.)
    if max(ends) < year - 1 and min(starts) < year - 45:
        return False                     # an older coach with the same name (Mack Brown at Seattle)
    return True


def build_history():
    data = json.loads((ROOT / 'coaching-staffs.json').read_text())
    people = {}   # name -> list of words that must appear in his article (his current team)
    for a, rows in data['nfl'].items():
        for n, _, _ in rows:
            people.setdefault(n, set()).update([NFL_NAMES['LA' if a == 'LA' else a][0].split()[-1]])
    for tm in data['cfb']:
        w = tm['t'].split()
        keys = {tm['t'], ' '.join(w[:-1]) if len(w) > 2 else w[0]}
        for n, _, _ in tm['s']:
            people.setdefault(n, set()).update(keys)
    for n, _, _ in data['former']:
        people.setdefault(n, set()).add('*')
    # Lookups are cached so each run only checks coaches it hasn't seen in 30 days, within a time budget.
    cache_f = HERE / 'wiki-cache.json'
    cache = json.loads(cache_f.read_text()) if cache_f.exists() else {}
    today = dt.date.today()
    fresh = lambda n: n in cache and cache[n].get('v') == 3 and (today - dt.date.fromisoformat(cache[n]['checked'])).days < 30
    prio = {}
    for a, rows in data['nfl'].items():
        for n, _, r in rows:
            prio[n] = min(prio.get(n, 9), 0 if r in ('HC', 'OC', 'DC', 'STC') else 2)
    for tm in data['cfb']:
        for n, _, r in tm['s']:
            prio[n] = min(prio.get(n, 9), 1 if r in ('HC', 'OC', 'DC', 'STC') else 3)
    for n in data.get('hot', {}).get('list', {}):
        prio[n] = 0
    for n, _, _ in data['former']:
        prio[n] = min(prio.get(n, 9), 1)
    todo = sorted((n for n in people if not fresh(n)), key=lambda n: (prio.get(n, 9), n))
    if '--offline' in sys.argv:       # rebuild from the cache only (parser changes), no lookups
        todo = []
    log(f'Careers: {len(todo)} coaches to look up ({len(people) - len(todo)} cached)')
    t0 = time.time()
    done = 0
    for i in range(0, len(todo), 10):
        if time.time() - t0 > 34 * 60:
            log(f'  time budget used; {len(todo) - i} left for the next run'); break
        batch = todo[i:i + 10]
        cands = []
        for n in batch:
            cands += [f'{n} (American football)', f'{n} (American football coach)', n]
        pages = wiki_pages(cands)
        for n in batch:
            need = people[n]
            got = None
            for c in (f'{n} (American football)', f'{n} (American football coach)', n):
                pg = pages.get(c)
                if not pg:
                    continue
                title, text = pg
                low = text.lower()
                if 'may refer to' in low[:3000] or '{{disambiguation' in low or '{{hndis' in low:
                    continue
                box = infobox(text)
                if not box or 'coach' not in box.lower():
                    continue
                if '*' not in need and not any(w.lower() in low for w in need if len(w) > 2):
                    continue   # a different person with the same name
                raw, alias = coach_params(text)
                car = career(raw, alias)
                if car:
                    got = (title, raw, alias)
                    break
            cache[n] = {'title': got[0] if got else '', 'raw': got[1] if got else {}, 'alias': {k: v for k, v in (got[2] if got else {}).items() if len(k) < 40},
                        'checked': today.isoformat(), 'v': 3}
            done += 1
        if i % 200 == 0:
            log(f'  checked {done}/{len(todo)}')
    cache_f.write_text(json.dumps(cache, separators=(',', ':'), ensure_ascii=False))
    hist, src = {}, {}
    rejected = []
    cur = {}   # name -> the history keys of the staffs he's on now
    for a, rows in data['nfl'].items():
        for n, _, _ in rows:
            cur.setdefault(n, set()).add(f'NFL:{a}')
    for tm in data['cfb']:
        for n, _, _ in tm['s']:
            cur.setdefault(n, set()).add(tm['t'])
    for n, v in cache.items():
        if n in people and v.get('raw'):
            car = career(v['raw'], v.get('alias', {}))   # re-parsed every run, so parser fixes apply without refetching
            if car and not same_person(n, v['title'], car, '*' in people[n], today.year, cur.get(n, ())):
                rejected.append(f"{n} -> {v['title']}")
                continue   # his team-site bio (bios.py) fills in instead
            if car:
                hist[n] = [c[:4] for c in car]
                src[n] = v['title']
    if rejected:
        log(f'Careers: {len(rejected)} Wikipedia matches look like a different person: ' + '; '.join(rejected[:40]))
    # a Former-bank legend can share a name with a current assistant (Mack Brown, Seahawks TEs): his career isn't theirs
    namesakes = {}
    for n in hist:
        if '*' in people.get(n, ()) and n in cur:
            other = sorted(k for k in cur[n] if not any(c[0] == k for c in hist[n]))
            if other:
                namesakes[n] = other
    out = {'built': today.isoformat(), 'careers': hist, 'pages': src, 'namesakes': namesakes}
    (ROOT / 'coaching-history.json').write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False))
    log(f'Careers: {len(hist)} of {len(people)} coaches have a Wikipedia coaching career on file')
    for n in ('Andy Reid', "Kevin O'Connell", 'Kirby Smart', 'Ryan Day', 'Dave Toub', 'Drew Petzing'):
        if n in hist:
            log(f'  sample {n}: {hist[n][:12]}')
    if '--debug' in sys.argv:
        pg = wiki_pages([src.get('Andy Reid', 'Andy Reid'), src.get('Kirby Smart', 'Kirby Smart')])
        for k, (t, text) in pg.items():
            log(f'--- infobox of {t}:')
            for line in infobox(text).split('\n')[:140]:
                log('   ' + line[:220])


def main():
    what = [a for a in sys.argv[1:] if not a.startswith('--')] or ['nfl', 'cfb', 'build', 'history']
    import subprocess
    try:
        if 'nfl' in what:
            update_nfl()
        if 'cfb' in what:
            update_cfb()
            # full staffs from each school's official site (head coaches stay with the carousel-tracked data)
            r = subprocess.run([sys.executable, str(HERE / 'cfb_sites.py')], capture_output=True, text=True, timeout=900)
            log('cfb sites:', (r.stdout.strip().splitlines() or [''])[0][:120], r.stderr[-300:])
        if 'build' in what:
            r = subprocess.run([sys.executable, str(HERE / 'build.py')], capture_output=True, text=True)
            log('build:', (r.stdout.strip().splitlines() or [''])[0][:120], r.stderr[-400:])
        if 'history' in what:
            build_history()
    finally:
        (HERE / 'last-run.txt').write_text(dt.datetime.utcnow().isoformat() + 'Z\n' + '\n'.join(LOG) + '\n')


if __name__ == '__main__':
    main()
