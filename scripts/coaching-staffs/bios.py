"""Fill in coaching careers that Wikipedia doesn't have, from the coach's bio on his team's website and from Grokipedia.

For every coach in coaching-staffs.json without a Wikipedia career:
  1. his bio on the NFL team site (/team/coaches-roster/<slug>) or the school's athletics site (Sidearm coach bio),
  2. failing that, his Grokipedia page (grokipedia.com/page/First_Last).
A bio's "coaching experience" list (one job per line: "2022-23 - Austin Peay - Linebackers") is used when there is one;
otherwise the bio's sentences are read for "<years> ... with/at <team> ... as <role>".

Results are cached in bios-cache.json (rechecked every 30 days) and merged into coaching-history.json:
careers[name] = [[teamKey, start, end, role], ...] and bios[name] = source URL. Wikipedia careers always win.

  python bios.py               look up coaches (time budget --budget MINUTES, default 35), then merge
  python bios.py --merge-only  just merge the cache into coaching-history.json (fast; run after update.py)
  python bios.py --test DIR    parse saved HTML files in DIR and print what was found
"""
import datetime as dt
import html as htmlmod
import json
import pathlib
import re
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from career_tidy import tidy_career

B = pathlib.Path(__file__).parent
ROOT = B.parents[1]
sys.path.insert(0, str(B))

UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'}
NOW = dt.date.today().year
CACHE_F = B / 'bios-cache.json'
LOG = []


def log(s):
    print(s, flush=True)
    LOG.append(s)


def norm(s):
    return re.sub(r'[^a-z]', '', (s or '').lower())


# ------------------------------------------------------------------ team names -> history keys
NFL_FULL = {
    'ARI': ['Arizona Cardinals', 'Phoenix Cardinals', 'St. Louis Cardinals'], 'ATL': ['Atlanta Falcons'], 'BAL': ['Baltimore Ravens'],
    'BUF': ['Buffalo Bills'], 'CAR': ['Carolina Panthers'], 'CHI': ['Chicago Bears'], 'CIN': ['Cincinnati Bengals'], 'CLE': ['Cleveland Browns'],
    'DAL': ['Dallas Cowboys'], 'DEN': ['Denver Broncos'], 'DET': ['Detroit Lions'], 'GB': ['Green Bay Packers'], 'HOU': ['Houston Texans'],
    'IND': ['Indianapolis Colts', 'Baltimore Colts'], 'JAX': ['Jacksonville Jaguars'], 'KC': ['Kansas City Chiefs'],
    'LV': ['Las Vegas Raiders', 'Oakland Raiders', 'Los Angeles Raiders'], 'LAC': ['Los Angeles Chargers', 'San Diego Chargers'],
    'LA': ['Los Angeles Rams', 'St. Louis Rams'], 'MIA': ['Miami Dolphins'], 'MIN': ['Minnesota Vikings'], 'NE': ['New England Patriots'],
    'NO': ['New Orleans Saints'], 'NYG': ['New York Giants'], 'NYJ': ['New York Jets'], 'PHI': ['Philadelphia Eagles'],
    'PIT': ['Pittsburgh Steelers'], 'SF': ['San Francisco 49ers'], 'SEA': ['Seattle Seahawks'], 'TB': ['Tampa Bay Buccaneers'],
    'TEN': ['Tennessee Titans', 'Tennessee Oilers', 'Houston Oilers'],
    'WAS': ['Washington Commanders', 'Washington Redskins', 'Washington Football Team'],
}
NICK = {'Cardinals': 'ARI', 'Falcons': 'ATL', 'Ravens': 'BAL', 'Bills': 'BUF', 'Panthers': 'CAR', 'Bears': 'CHI', 'Bengals': 'CIN',
        'Browns': 'CLE', 'Cowboys': 'DAL', 'Broncos': 'DEN', 'Lions': 'DET', 'Packers': 'GB', 'Texans': 'HOU', 'Colts': 'IND',
        'Jaguars': 'JAX', 'Chiefs': 'KC', 'Raiders': 'LV', 'Chargers': 'LAC', 'Rams': 'LA', 'Dolphins': 'MIA', 'Vikings': 'MIN',
        'Patriots': 'NE', 'Saints': 'NO', 'Giants': 'NYG', 'Jets': 'NYJ', 'Eagles': 'PHI', 'Steelers': 'PIT', '49ers': 'SF',
        'Seahawks': 'SEA', 'Buccaneers': 'TB', 'Bucs': 'TB', 'Titans': 'TEN', 'Commanders': 'WAS', 'Redskins': 'WAS'}
NFL_ONLY = {'Steelers', 'Packers', 'Jets', 'Bills', 'Giants', 'Browns', 'Chiefs', 'Colts', 'Commanders', 'Redskins', 'Bucs'}
# short names a bio uses -> the college's full name (as Wikipedia / the staff data spell it)
COLLEGE_ALIAS = {
    'LSU': 'LSU Tigers', 'Louisiana State': 'LSU Tigers', 'Louisiana State University': 'LSU Tigers', 'USC': 'USC Trojans',
    'Southern California': 'USC Trojans', 'UCF': 'UCF Knights', 'SMU': 'SMU Mustangs', 'TCU': 'TCU Horned Frogs', 'BYU': 'BYU Cougars',
    'UCLA': 'UCLA Bruins', 'UNLV': 'UNLV Rebels', 'UTSA': 'UTSA Roadrunners', 'UTEP': 'UTEP Miners', 'UAB': 'UAB Blazers',
    'Ole Miss': 'Ole Miss Rebels', 'Mississippi': 'Ole Miss Rebels', 'Pitt': 'Pittsburgh Panthers', 'Miami (Fla.)': 'Miami Hurricanes',
    'Miami (FL)': 'Miami Hurricanes', 'Miami (Ohio)': 'Miami RedHawks', 'Miami (OH)': 'Miami RedHawks', 'Miami University': 'Miami RedHawks',
    'Louisiana-Lafayette': "Louisiana Ragin' Cajuns", 'Louisiana–Lafayette': "Louisiana Ragin' Cajuns", 'UL Lafayette': "Louisiana Ragin' Cajuns",
    'Louisiana': "Louisiana Ragin' Cajuns", 'ULM': 'Louisiana–Monroe Warhawks', 'Louisiana-Monroe': 'Louisiana–Monroe Warhawks',
    'NC State': 'NC State Wolfpack', 'North Carolina State': 'NC State Wolfpack', 'UConn': 'UConn Huskies', 'Connecticut': 'UConn Huskies',
    'UMass': 'UMass Minutemen', 'Massachusetts': 'UMass Minutemen', 'FIU': 'FIU Panthers', 'FAU': 'Florida Atlantic Owls',
    'Southern Miss': 'Southern Miss Golden Eagles', 'Southern Mississippi': 'Southern Miss Golden Eagles', 'WKU': 'Western Kentucky Hilltoppers',
    'Middle Tennessee State': 'Middle Tennessee Blue Raiders', 'MTSU': 'Middle Tennessee Blue Raiders', 'App State': 'Appalachian State Mountaineers',
    'Hawaii': "Hawaii Rainbow Warriors", "Hawai'i": 'Hawaii Rainbow Warriors', 'Penn State': 'Penn State Nittany Lions',
    'Cal': 'California Golden Bears', 'California': 'California Golden Bears', 'Army': 'Army Black Knights', 'Navy': 'Navy Midshipmen',
    'Air Force': 'Air Force Falcons', 'Notre Dame': 'Notre Dame Fighting Irish', 'Texas A&M': 'Texas A&M Aggies', 'Georgia Tech': 'Georgia Tech Yellow Jackets',
    'University of Washington': 'Washington Huskies', 'University of Michigan': 'Michigan Wolverines', 'University of Texas': 'Texas Longhorns',
    'University of Florida': 'Florida Gators', 'University of Georgia': 'Georgia Bulldogs', 'University of Kansas': 'Kansas Jayhawks',
    'University of Miami': 'Miami Hurricanes', 'University of Pittsburgh': 'Pittsburgh Panthers', 'University of North Carolina': 'North Carolina Tar Heels',
    'University of South Carolina': 'South Carolina Gamecocks', 'Oklahoma State': 'Oklahoma State Cowboys', 'Washington State': 'Washington State Cougars',
}
# one-word college names that are also NFL cities: in a bio's sentences these usually mean the NFL team, so they're not read there
NFL_CITY = {'Pittsburgh', 'Houston', 'Buffalo', 'Cincinnati', 'Tennessee', 'Arizona', 'Minnesota', 'Carolina', 'Indianapolis', 'Jacksonville',
            'Denver', 'Seattle', 'Detroit', 'Chicago', 'Dallas', 'Atlanta', 'Baltimore', 'Cleveland', 'Philadelphia', 'Washington', 'Miami'}
ROLE_WORD = re.compile(r'coach|coordinator|assistant|analyst|quality control|intern|fellow|director|graduate|\bGA\b|linebackers|backs|line\b|'
                       r'receivers|ends\b|quarterbacks|safeties|cornerbacks|secondary|special teams|nickels?|defensive|offensive|recruiting|strength|'
                       r'head coach|specialist|consultant|scout|tight', re.I)
NOT_COACHING = re.compile(r'\b(player|played|playing|letter(?:ed|man)|signed|drafted|waived|released|roster|starter|started \d+ games|captain|'
                          r'All-|bachelor|master|degree|graduat(?:ed|e) from|born|married|wife|children)\b', re.I)


def build_teams(data, hist):
    """name -> key, for NFL names/nicknames and every college known to the staff data or the career history."""
    full = {}
    for a, ns in NFL_FULL.items():
        for n in ns:
            full[n] = 'NFL:' + a
    fbs = set(t['t'] for t in data['cfb'])
    seen = {}
    for car in hist.get('careers', {}).values():
        for k, *_ in car:
            if not k.startswith('NFL:') and len(k) < 60 and not re.search(r'High School|Academy|\bHS\b', k):
                seen[k] = seen.get(k, 0) + 1
    colleges = fbs | {k for k, c in seen.items() if c >= 2}
    short = {}
    for c in colleges:
        full.setdefault(c, c)
        w = c.split()
        for cut in (1, 2, 3):
            if len(w) > cut:
                s = ' '.join(w[:-cut])
                if len(s) < 3 or s.lower() in ('the', 'new', 'north', 'south', 'east', 'west', 'central', 'saint', 'new york', 'los angeles'):
                    continue
                if len(s.split()) == 1 and c not in fbs:
                    continue     # one-word names only for the schools in the staff data ("Houston", "Auburn")
                short.setdefault(s, []).append(c)
    for s, cs in short.items():
        cs = sorted(set(cs), key=lambda c: (c not in fbs, -seen.get(c, 0), len(c)))
        if len(cs) == 1 or cs[0] in fbs and cs[1] not in fbs or seen.get(cs[0], 0) >= 3 * max(1, seen.get(cs[1], 0)):
            full.setdefault(s, cs[0])
    # prefer the staff data's FBS names for an ambiguous short name ("Miami" -> skip, too ambiguous)
    for s, k in COLLEGE_ALIAS.items():
        full[s] = k
    full.pop('Miami', None)       # Florida or Ohio: too ambiguous on its own
    # longest names first so "Iowa State" wins over "Iowa"
    names = sorted(full, key=len, reverse=True)
    # "Delaware State" must not read as Delaware, nor "Texas Southern" as Texas: a school word right after the match rejects it
    pat = re.compile(r'(?<![A-Za-z])(' + '|'.join(re.escape(n) for n in names) + r')(?![A-Za-z])(?!\s+(?:State|Tech|A&M|Southern|Christian|Methodist|Baptist|Wesleyan|Lutheran|Poly|University|College|Community)\b)')
    nick = re.compile(r'(?<![A-Za-z])(?:the )?(' + '|'.join(re.escape(n) for n in NICK) + r")(?:'s?)?(?![A-Za-z])")
    return full, pat, nick


class Teams:
    def __init__(self, data, hist):
        self.full, self.pat, self.nick = build_teams(data, hist)
        self.college_nicks = {' '.join(t['t'].split()[-2:]) for t in data['cfb']} | {' '.join(k.split()[-2:]) for k in self.full.values() if not k.startswith('NFL:')}

    def find_all(self, text):
        """[(pos, key, matched text)] for every team named in text."""
        out = []
        for m in self.pat.finditer(text):
            if m.group(1) in NFL_CITY:
                continue
            out.append((m.start(), self.full[m.group(1)], m.group(1)))
        for m in self.nick.finditer(text):
            if not any(p <= m.start(1) < p + len(t) for p, _, t in out):
                k = self.nick_key(m.group(1), text, m.start(1))
                if k:
                    out.append((m.start(1), k, m.group(1)))
        return sorted(out)

    home = ''     # the school whose bio is being read
    def nick_key(self, nick, text, pos):
        """A bare nickname ("the Lions", "the Cardinals") is the NFL club only when nothing else can be meant:
        the bio's own school if its name ends with it (Penn State Nittany Lions), nobody if a college name ends with
        the words in front of it ("Golden Eagles", "Nittany Lions"), and the NFL club only if the nickname is NFL-only
        or the same text says NFL or names the club's city."""
        a = NICK[nick]
        if self.home.startswith('NFL'):
            return 'NFL:' + a          # an NFL club's own bio page: nicknames are NFL clubs
        if self.home and not self.home.startswith('NFL') and re.search(r'\b' + re.escape(nick) + r'$', self.home):
            return self.home
        before = text[max(0, pos - 30):pos]
        w = re.search(r"([A-Z][\w.'’-]+)\s+$", before)
        if w and w.group(1) not in ('The', 'the', 'NFL') and w.group(1) + ' ' + nick in self.college_nicks:
            return None
        if nick in NFL_ONLY or re.search(r'\bNFL\b|\bNational Football League\b', text):
            return 'NFL:' + a
        if any(re.search(r'\b' + re.escape(full.rsplit(' ', 1)[0]) + r'\b', text) for full in NFL_FULL.get(a, [])):
            return 'NFL:' + a
        return None

    def lead(self, text):
        """The team a line starts with: (key, rest of line) or (None, text)."""
        t = re.sub(r'^(?:the |The )', '', text.strip())
        m = self.pat.match(t)
        if not m or m.end() < len(t.split(' (')[0].strip()) and t.startswith('University of'):
            t = re.sub(r'^University of ', '', t)
            m = self.pat.match(t)
        if m:
            return self.full[m.group(1)], t[m.end():]
        m = self.nick.match(t)
        if m:
            k = self.nick_key(m.group(1), text, 0)
            if k:
                return k, t[m.end():]
        return None, text


# ------------------------------------------------------------------ parsing
ABBR = [(r'\bHC\b', 'Head coach'), (r'\bAHC\b', 'Assistant head coach'), (r'\bOC\b', 'Offensive coordinator'), (r'\bDC\b', 'Defensive coordinator'),
        (r'\bSTC\b', 'Special teams coordinator'), (r'\bGA\b', 'Graduate assistant'), (r'\bQC\b', 'Quality control'), (r'\bQBs?\b', 'Quarterbacks'),
        (r'\bRBs?\b', 'Running backs'), (r'\bWRs?\b', 'Wide receivers'), (r'\bTEs?\b', 'Tight ends'), (r'\bOL\b', 'Offensive line'),
        (r'\bDL\b', 'Defensive line'), (r'\bLBs?\b', 'Linebackers'), (r'\bDBs?\b', 'Defensive backs'), (r'\bST\b', 'Special teams'),
        (r'\bAsst\.?', 'Assistant'), (r'\bDef\.', 'Defensive'), (r'\bOff\.', 'Offensive'), (r'\bCoord\.', 'Coordinator')]


def role_fmt(r):
    r = htmlmod.unescape(r or '')
    r = re.sub(r'\s*\((?:[^()]*\d{4}[^()]*|interim)\)', '', r)
    r = re.sub(r'\s+', ' ', r).strip(' ,;:–—-/.')
    if re.fullmatch(r'\(([^()]*)\)?|([^()]*)\)', r):           # "(wide receivers)" / "(running backs/kickoff return"
        r = r.strip('()').strip()
    if re.search(r"\b(?:he|his|him|was|were|is|named|hired|joined|spent|served|helped|after|before|where|when)\b", r, re.I) or re.match(r'^[A-Z][a-z]+ \(', r):
        return ''                                                # a sentence fragment, not a title
    for pat, full in ABBR:
        r = re.sub(pat, full, r)
    r = re.sub(r'^(?:a|an|the|its|his|team\'s|the team\'s|club\'s)\s+', '', r, flags=re.I)
    r = re.sub(r"^(?:[A-Z][\w.&-]*\s){0,3}?[\w.&-]+['’]s\s+(?=\w)", '', r)      # "School's ...", "Sacramento State's ..."
    r = re.sub(r"^(?:team|club|school|program)['’]s\s+", '', r, flags=re.I)
    if not r or len(r) > 80 or not ROLE_WORD.search(r):
        return ''
    r = r[:1].upper() + r[1:].lower()
    r = re.sub(r'\b(nfl|qb|ii|iii)\b', lambda m: m.group(1).upper(), r)
    return r


def yspan(a, b):
    a = int(a)
    if not b:
        return a, a
    if re.match(r'pres|curr', b, re.I):
        return a, NOW
    b = b.strip()
    if len(b) == 2:
        b = str(a)[:2] + b
    b = int(b)
    return (a, b) if a <= b <= NOW + 1 else (a, a)


LINE = re.compile(r'^\s*((?:19|20)\d\d)(?:\s*[-–—/]\s*((?:19|20)?\d\d|present|pres\.?|current))?\s*[:,–—-]?\s*(.+)$', re.I)


def parse_lines(lines, teams):
    """Structured career lists: '2022-23 - Austin Peay - Linebackers', '2021 Washington Commanders Defensive Assistant'."""
    out = []
    for ln in lines:
        ln = htmlmod.unescape(ln).replace('\xa0', ' ').strip()
        m = LINE.match(ln)
        if not m or len(ln) > 160:
            continue
        a, b = yspan(m.group(1), m.group(2))
        rest = m.group(3).strip()
        if re.match(r'(season|draft|nfl draft|pro bowl|super bowl|bowl\b)', rest, re.I) or NOT_COACHING.search(rest):
            continue
        parts = [p.strip() for p in re.split(r'\s+[–—-]\s+|\s*\|\s*|,\s+|:\s+', rest) if p.strip()]
        key = role = None
        if len(parts) >= 2:
            for i, p in enumerate(parts):
                k, tail = teams.lead(p)
                if k and not tail.strip(' ()'):
                    key = k
                    role = role_fmt(' '.join(parts[i + 1:]) or ' '.join(parts[:i]))
                    break
            if not key and ROLE_WORD.search(' '.join(parts[1:])) and not ROLE_WORD.search(parts[0]) and re.match(r'[A-Z]', parts[0]):
                key, role = parts[0], role_fmt(' '.join(parts[1:]))     # a school not in our lists: keep its name as written
        if not key:
            k, tail = teams.lead(rest)
            if k:
                key, role = k, role_fmt(tail)
        if not key:
            m2 = re.match(r"^((?:[A-Z][\w.&'’()-]*)(?:\s+(?:[A-Z][\w.&'’()-]*|of|the|at|and|de|la))*)\s*,?\s+([a-z].*)$", rest.strip())
            if m2 and ROLE_WORD.search(m2.group(2)) and not ROLE_WORD.search(m2.group(1)):
                k, tail = teams.lead(m2.group(1))
                key, role = (k if k and not tail.strip() else m2.group(1).strip(' ,')), role_fmt(m2.group(2))
        if key and role:
            out.append([key, a, b, role])
    return out


YEARS = re.compile(r'((?:19|20)\d\d)(?:\s*[-–—]\s*((?:19|20)?\d\d|present))?(?!\d)')
AS_ROLE = re.compile(r"\bas (?:a |an |the |its |his |their )?((?:[A-Za-z/&'’.-]+ ){0,6}?(?:coach(?:es)?|coordinator|assistant|analyst|intern|fellow|director|consultant|specialist)\b"
                     r"(?: (?:of|for) (?:football |player )?(?:operations|player personnel|player development|personnel|recruiting|quality control|strength and conditioning|sports performance))?(?:/[a-z ]+(?:coach|coordinator))?)", re.I)


def parse_prose(text, teams, skip_years=()):
    """Read 'spent the 2024 season with the Dallas Cowboys as an assistant defensive backs coach' style sentences."""
    out = []
    text = htmlmod.unescape(text).replace('\xa0', ' ')
    for sent in re.split(r'(?<=[.!?])\s+(?=[A-Z])', text):
        if len(sent) > 600 or not re.search(r'coach|coordinator|assistant|analyst|intern|fellow', sent, re.I):
            continue
        for clause in re.split(r';|\s(?:before|after|following|prior to|then|while)\s|,\s(?:and|where|which)\s', sent):
            if NOT_COACHING.search(clause) and not re.search(r'coach', clause, re.I):
                continue
            ts = teams.find_all(clause)
            rm = AS_ROLE.search(clause)
            yms = [(m.start(), yspan(m.group(1), m.group(2))) for m in YEARS.finditer(clause)]
            yms = [(p, y) for p, y in yms if y[0] >= 1960 and y not in skip_years]
            if not ts or not rm or not yms:
                continue
            ts = [x for x in ts if not re.search(r'(?:join(?:ed|ing)|left|leaving|before)\s+(?:the\s+)?$', clause[:x[0]][-25:])]
            ks = list(dict.fromkeys(k for _, k, _ in ts))
            if not ks:
                continue
            if len(ks) > 1:     # several teams named: the one right next to "as <role>"
                near = sorted(ts, key=lambda x: min(abs(x[0] - rm.start()), abs(x[0] - rm.end())))
                if min(abs(near[0][0] - rm.start()), abs(near[0][0] - rm.end())) > 45:
                    continue
                ks = [near[0][1]]
            role = role_fmt(rm.group(1))
            if not role:
                continue
            tpos = next(p for p, k, _ in ts if k == ks[0])
            a, b = min(yms, key=lambda py: min(abs(py[0] - tpos), abs(py[0] - rm.start())))[1]   # the years nearest the team / role
            out.append([ks[0], a, b, role])
    return out


def home_team(k, home):
    """A college bio that says "the Lions" or "the Cardinals" means its own school (Penn State, Louisville), not the NFL team:
    a bare NFL nickname is matched as the NFL club, so put it back on the school whose name ends in that nickname."""
    if home and not home.startswith('NFL') and k.startswith('NFL:'):
        nick = next((n for n, a in NICK.items() if a == k[4:] and ' ' not in n), '')
        if nick and re.search(r'\b' + re.escape(nick) + r'$', home, re.I):
            return home
    return k


def clean(car):
    seen, out = set(), []
    for k, a, b, r in sorted(car, key=lambda x: (x[1], x[2])):
        if (k, a, b, r.lower()) in seen or a < 1960 or b > NOW + 1:
            continue
        seen.add((k, a, b, r.lower()))
        out.append([k, a, b, r])
    return out


def blank_name(text, name):
    """'Teryl Austin joined...' must not read as Austin Peay: the coach's own name becomes 'He'."""
    if not name:
        return text
    parts = [p for p in re.sub(r'\b(Jr|Sr|II|III|IV)\.?$', '', name).split() if len(p) > 2]
    text = text.replace(name, 'He')
    for p in parts:
        text = re.sub(r'(?<![A-Za-z])' + re.escape(p) + r"(?:'s)?(?![A-Za-z])", 'He', text)
    return text


YCELL = re.compile(r'^\s*((?:19|20)\d\d)(?:\s*[-–—/]\s*((?:19|20)?\d\d|present|pres\.?|current))?\s*$', re.I)
TFIRST = re.compile(r'^\s*([A-Z][^,\d]{1,60}?),?\s*\(?\s*((?:19|20)\d\d(?:\s*[-–—]\s*(?:(?:19|20)?\d\d|present|current))?)\s*\)?\s*[,:–—-]\s*(.{3,120})$', re.I)


def table_lines(nodes):
    """Career tables: Year(s) | School | Position [| Bowl | Result] -> '2024 - Texas Tech - Position'."""
    out = []
    for n in nodes:
        for tr in n.find_all('tr'):
            cells = [c.get_text(' ', strip=True) for c in tr.find_all(['td', 'th'])]
            for i, c in enumerate(cells):
                if YCELL.match(c):
                    rest = [x for x in cells[i + 1:i + 3] if x]
                    if len(rest) == 2:
                        out.append(f'{c.strip()} - {rest[0]} - {rest[1]}')
                    break
    return out


def team_first_lines(nodes):
    """'North Carolina, 2025, special teams coordinator' / 'Navy (1994-96) - graduate assistant'."""
    out = []
    for n in nodes:
        for p in n.find_all(['p', 'li']):
            t = p.get_text(' ', strip=True).replace('\xa0', ' ')
            m = TFIRST.match(t)
            if m and ROLE_WORD.search(m.group(3)):
                out.append(f'{m.group(2)} - {m.group(1).strip(" ,")} - {m.group(3)}')
    return out


def from_bio_html(html, teams, name=''):
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(html, 'html.parser')
    for t in soup(['script', 'style', 'noscript', 'nav', 'header', 'footer', 'svg']):   # not 'form': ASP.NET Sidearm pages wrap the whole page in one
        t.decompose()
    for br in soup.find_all('br'):
        br.replace_with('\n')
    body = (soup.select_one('.nfl-c-biography') and soup.select('.nfl-c-biography')) or \
        soup.select('.sidearm-roster-coach-bio, .s-person-details__bio, .sidearm-coach-bio, [class*="coach-bio"], [class*="biography"], [class*="bio-content"], .card')
    nodes = body if body else [soup.body or soup]
    lines, paras = [], []
    for n in nodes:
        for ln in n.get_text('\n').split('\n'):
            ln = ln.strip()
            if ln:
                lines.append(ln)
        for p in n.find_all(['p', 'li', 'div']):
            if p.find(['p', 'div']):
                continue
            t = p.get_text(' ', strip=True)
            if len(t) > 40:
                paras.append(t)
    lines += table_lines(nodes) + team_first_lines(nodes)
    lines = [blank_name(l, name) for l in dict.fromkeys(lines)]
    paras = [blank_name(p, name) for p in dict.fromkeys(paras)]
    car = parse_lines(lines, teams)
    if len(car) >= 2:
        return clean(car), 'list'
    car += parse_prose(' '.join(paras), teams)
    return clean(car), 'text'


def from_grok_html(html, teams, name=''):
    """Grokipedia: 'Coaching career' sub-headings like 'Detroit Lions (2021–present)', plus the article's sentences."""
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(html, 'html.parser')
    for t in soup(['script', 'style', 'noscript', 'nav', 'header', 'footer']):
        t.decompose()
    car = []
    heads = soup.find_all(['h2', 'h3', 'h4'])
    in_coach = False
    for h in heads:
        t = h.get_text(' ', strip=True)
        if h.name == 'h2':
            in_coach = bool(re.search(r'coach', t, re.I))
            continue
        if not in_coach:
            continue
        m = re.match(r'(.+?)\s*(?:\((?:first|second|third) stint\))?\s*\(((?:19|20)\d\d)(?:\s*[–—-]\s*((?:19|20)?\d\d|present))?\)\s*$', t)
        if not m:
            continue
        k, tail = teams.lead(m.group(1))
        if not k and re.search(r'\b(roles?|positions?|career|tenure|years|early|initial|return|stints?|coaching|assistant|later|first|head)\b', m.group(1), re.I):
            continue
        key = k or m.group(1).strip()
        a, b = yspan(m.group(2), m.group(3))
        txt = ''
        for sib in h.find_all_next(['p', 'span', 'h2', 'h3', 'h4']):
            if sib.name in ('h2', 'h3', 'h4'):
                break
            if sib.name == 'span' and not sib.has_attr('data-tts-block'):
                continue
            txt += ' ' + sib.get_text(' ', strip=True)
            if len(txt) > 1500:
                break
        rm = AS_ROLE.search(blank_name(txt, name))
        role = role_fmt(rm.group(1)) if rm else ''
        car.append([key, a, b, role or 'Coach'])
    if len(car) < 2:
        art = soup.find('article') or soup.body or soup
        paras = [p.get_text(' ', strip=True) for p in art.select('p, span[data-tts-block]')]
        car += parse_prose(blank_name(' '.join(paras), name), teams)
    return clean(car)


# ------------------------------------------------------------------ fetching
def fetch(S, url):
    try:
        r = S.get(url, headers=UA, timeout=25)
        if r.status_code != 200:
            return ''
        r.encoding = 'utf-8'
        return r.text
    except Exception as e:
        log(f'  fetch failed {url}: {e!r}')
        return ''


NFL_SITES = {
    'ARI': 'azcardinals.com', 'ATL': 'atlantafalcons.com', 'BAL': 'baltimoreravens.com', 'BUF': 'buffalobills.com',
    'CAR': 'panthers.com', 'CHI': 'chicagobears.com', 'CIN': 'bengals.com', 'CLE': 'clevelandbrowns.com',
    'DAL': 'dallascowboys.com', 'DEN': 'denverbroncos.com', 'DET': 'detroitlions.com', 'GB': 'packers.com',
    'HOU': 'houstontexans.com', 'IND': 'colts.com', 'JAX': 'jaguars.com', 'KC': 'chiefs.com',
    'LAC': 'chargers.com', 'LA': 'therams.com', 'LAR': 'therams.com', 'LV': 'raiders.com', 'MIA': 'miamidolphins.com',
    'MIN': 'vikings.com', 'NE': 'patriots.com', 'NO': 'neworleanssaints.com', 'NYG': 'giants.com',
    'NYJ': 'newyorkjets.com', 'PHI': 'philadelphiaeagles.com', 'PIT': 'steelers.com', 'SEA': 'seahawks.com',
    'SF': '49ers.com', 'TB': 'buccaneers.com', 'TEN': 'tennesseetitans.com', 'WAS': 'commanders.com',
}


def name_match(n, slug):
    a, b = norm(n), norm(re.sub(r'-\d+$', '', slug))
    if a == b:
        return True
    last = norm(n.split()[-1] if not re.search(r'\b(Jr|Sr|II|III|IV)\.?$', n) else n.split()[-2])
    if not (len(last) > 2 and b.endswith(last)):
        return False
    # the first name must match too: "Cagen Clark" is not Christian Clark, nor "Skyler Jones" Spencer Jones
    first, sf = norm(n.split()[0]), b[:-len(last)]
    if not sf or not first:
        return False
    alt = {first} | {x for pair in NICKNAMES for x in pair if first in pair}
    return any(sf.startswith(f[:3]) or f.startswith(sf) for f in alt if f)


NICKNAMES = [('mike', 'michael'), ('matt', 'matthew'), ('chris', 'christopher'), ('tony', 'anthony'), ('bill', 'william'), ('will', 'william'),
             ('bob', 'robert'), ('rob', 'robert'), ('jim', 'james'), ('joe', 'joseph'), ('dan', 'daniel'), ('danny', 'daniel'), ('dave', 'david'),
             ('tom', 'thomas'), ('nick', 'nicholas'), ('andy', 'andrew'), ('drew', 'andrew'), ('steve', 'steven'), ('steve', 'stephen'),
             ('ben', 'benjamin'), ('sam', 'samuel'), ('alex', 'alexander'), ('josh', 'joshua'), ('zach', 'zachary'), ('jon', 'jonathan'),
             ('tim', 'timothy'), ('pat', 'patrick'), ('ed', 'edward'), ('greg', 'gregory'), ('jeff', 'jeffrey'), ('ken', 'kenneth'),
             ('kenny', 'kenneth'), ('rick', 'richard'), ('rich', 'richard'), ('ron', 'ronald'), ('larry', 'lawrence'), ('jerry', 'gerald'),
             ('charlie', 'charles'), ('chuck', 'charles'), ('ted', 'theodore'), ('tj', 'thomas'), ('aj', 'anthony'), ('jj', 'john')]


def nfl_links(S, host):
    for path in ('/team/coaches-roster/', '/team/coaches/'):
        h = fetch(S, f'https://www.{host}{path}')
        links = sorted(set(re.findall(r'href="((?:https://www\.' + re.escape(host) + r')?/team/coaches(?:-roster)?/[a-z0-9-]+/?)"', h)))
        links = [l for l in links if l.rstrip('/').split('/')[-1] not in ('coaches-roster', 'coaches')]
        if links:
            return [l if l.startswith('http') else f'https://www.{host}{l}' for l in links]
    return []


def cfb_links(S, host):
    from cfb_sites import PATHS
    for path in PATHS:
        h = fetch(S, f'https://{host}{path}')
        links = sorted(set(re.findall(r'href="((?:https?://[^"/]*' + re.escape(host) + r')?/(?:sports/[^"/]+/roster/coaches|staff-directory|sports/[^"/]+/roster/staff)/[a-z0-9-]+/\d+/?)"', h)))
        # newer layouts: /sports/football/roster/season/2026/staff/<name>, /roster/coach/<name>/, /staff/<name>
        links += sorted(set(re.findall(r'href="((?:https?://[^"/]*' + re.escape(host) + r')?/(?:sports/[^"/]+/roster/season/[0-9-]+/staff|sports/[^"/]+/roster/coach|staff)/[a-z0-9-]+/?)"', h)))
        if links:
            return [l if l.startswith('http') else f'https://{host}{l}' for l in links]
    return []


PARSER_DATE = '2026-12-13'
PARSER_VERSION = 3      # bump after any fix to how bios are read, so every cached bio is read again


def main():
    import requests
    S = requests.Session()
    data = json.loads((ROOT / 'coaching-staffs.json').read_text())
    hist_f = ROOT / 'coaching-history.json'
    hist = json.loads(hist_f.read_text())
    cache = json.loads(CACHE_F.read_text()) if CACHE_F.exists() else {}
    teams = Teams(data, hist)
    today = dt.date.today()
    bio_names = set(hist.get('bios', {}))
    has_wiki = {n for n, c in hist.get('careers', {}).items() if c and n not in bio_names}

    def stale(n):
        v = cache.get(n)
        if not v:
            return True
        try:
            if v.get('manual'):                         # checked by hand against the official bio: keep it
                return False
            if v.get('parser') != PARSER_VERSION:      # read by an older version of the reader: read it again     # re-read after reader fixes (ASP.NET pages, tables, prose titles)
                return True
            return (today - dt.date.fromisoformat(v['checked'])).days > 30
        except Exception:
            return True

    merge_only = '--merge-only' in sys.argv
    budget = 35
    if '--budget' in sys.argv:
        budget = float(sys.argv[sys.argv.index('--budget') + 1])
    t0 = time.time()
    left = lambda: budget * 60 - (time.time() - t0)

    if not merge_only:
        # NFL staffs first, then college coordinators/head coaches, then the rest of college
        nfl_todo = {}
        for t, s in data['nfl'].items():
            for n, title, r in s:
                if n not in has_wiki and stale(n):
                    nfl_todo.setdefault(t, []).append(n)
        log(f'NFL: {sum(map(len, nfl_todo.values()))} coaches without a Wikipedia career to look up')
        for t, names in nfl_todo.items():
            if left() < 60:
                break
            host = NFL_SITES.get(t)
            links = nfl_links(S, host) if host else []
            got = 0
            for n in names:
                if left() < 30:
                    break
                url = next((l for l in links if name_match(n, l.rstrip('/').split('/')[-1])), None)
                car, how = [], ''
                if url:
                    h = fetch(S, url)
                    if h:
                        teams.home = 'NFL:' + ('LA' if t == 'LAR' else t)
                        car, how = from_bio_html(h, teams, n)
                        teams.home = ''
                if not car:
                    gurl = 'https://grokipedia.com/page/' + n.replace(' ', '_')
                    h = fetch(S, gurl)
                    nick = next((k for k, a in NICK.items() if a == ('LA' if t == 'LAR' else t)), '')
                    # same name, different person is common: the page must name his current team and read as a coach's
                    if h and re.search(r'football', h[:200000], re.I) and re.search(r'\bcoach', h, re.I) and nick and re.search(r'\b' + re.escape(nick) + r'\b', h):
                        car = from_grok_html(h, teams, n)
                        if len(car) >= 2:
                            url, how = gurl, 'grok'
                cache[n] = {'src': url if car else '', 'car': car, 'how': how, 'checked': today.isoformat(), 'team': t, 'parser': PARSER_VERSION}
                got += bool(car)
            log(f'  {t}: {len(links)} bio links, {got}/{len(names)} careers found')

        cfb_todo = {}
        prio = {}
        for tm in data['cfb']:
            for n, title, r in tm['s']:
                if n not in has_wiki and stale(n):
                    cfb_todo.setdefault(tm['t'], []).append(n)
                    prio[tm['t']] = min(prio.get(tm['t'], 9), 0 if r in ('HC', 'OC', 'DC', 'STC') else 1)
        log(f'College: {sum(map(len, cfb_todo.values()))} coaches without a Wikipedia career to look up')
        from cfb_sites import SITES
        done_schools = 0
        for school in sorted(cfb_todo, key=lambda s: (prio.get(s, 9), s)):
            if left() < 90:
                log(f'  time budget used; {len(cfb_todo) - done_schools} schools left for the next run')
                break
            host = SITES.get(school)
            links = cfb_links(S, host) if host else []
            got = 0
            names = cfb_todo[school]
            for n in names:
                if left() < 30:
                    break
                url = next((l for l in links if name_match(n, l.rstrip('/').split('/')[-2] if re.search(r'/\d+/?$', l) else l.rstrip('/').split('/')[-1])), None)
                car, how = [], ''
                if url:
                    h = fetch(S, url)
                    if h:
                        teams.home = school
                        car, how = from_bio_html(h, teams, n)
                        teams.home = ''
                cache[n] = {'src': url if car else '', 'car': car, 'how': how, 'checked': today.isoformat(), 'team': school, 'parser': PARSER_VERSION}
                got += bool(car)
            done_schools += 1
            log(f'  {school}: {len(links)} bio links, {got}/{len(names)} careers found')
        CACHE_F.write_text(json.dumps(cache, separators=(',', ':'), ensure_ascii=False))

    # merge: only for coaches Wikipedia doesn't cover
    careers, bios = hist.setdefault('careers', {}), {}
    for n in list(hist.get('bios', {})):
        careers.pop(n, None)
    people = {n for s in data['nfl'].values() for n, *_ in s} | {n for t in data['cfb'] for n, *_ in t['s']}
    curk = {}
    for a, rows in data['nfl'].items():
        for n, *_ in rows:
            curk.setdefault(n, set()).add(f'NFL:{a}')
    for t in data['cfb']:
        for n, *_ in t['s']:
            curk.setdefault(n, set()).add(t['t'])
    added = 0
    for n, v in cache.items():
        if n in people and v.get('car') and 'grokipedia' in (v.get('src') or '') and not any(c[0] in curk.get(n, ()) for c in v['car']):
            ends = [b or a for _, a, b, _ in v['car'] if a]
            if ends and max(ends) < NOW - 1:
                continue   # a Grokipedia page by name that stops years ago: likely someone else with his name
        if n in people and v.get('car') and not careers.get(n):
            car = [[home_team(k, v.get('team')), a, b, role_fmt(r) or r] for k, a, b, r in v['car']]
            careers[n] = car
            bios[n] = v['src']
            added += 1
    hist['bios'] = bios
    for n in list(careers):                 # last cleanup: no half-parsed schools, bio sentences or personal details in any career
        careers[n] = tidy_career(careers[n], curk.get(n, ()))
        if not careers[n]:
            careers.pop(n)
    hist_f.write_text(json.dumps(hist, separators=(',', ':'), ensure_ascii=False))
    log(f'Merged {added} careers from team bios / Grokipedia into coaching-history.json '
        f'({sum(1 for n in people if careers.get(n))} of {len(people)} coaches now have a career on file)')
    (B / 'bios' / 'last-run.txt').write_text('\n'.join(LOG[-400:]) + '\n')


NAMES = {'nfl_bio_teryl-austin.html': 'Teryl Austin', 'nfl_bio_brent-jackson.html': 'Brent Jackson', 'nfl_bio_cristian-garcia.html': 'Cristian Garcia',
         'grok_Kelvin_Sheppard.html': 'Kelvin Sheppard', 'grok_Jimmy_Lake.html': 'Jimmy Lake', 'grok_Patrick_Graham.html': 'Patrick Graham'}


def sample(count):
    """Diagnostics: save the bio pages of coordinators the lookup found nothing for, to see why (bios/samples/)."""
    import requests
    S = requests.Session()
    data = json.loads((ROOT / 'coaching-staffs.json').read_text())
    hist = json.loads((ROOT / 'coaching-history.json').read_text())
    teams = Teams(data, hist)
    from cfb_sites import SITES
    out = B / 'bios' / 'samples'
    out.mkdir(parents=True, exist_ok=True)
    seen, report = set(), []
    for tm in data['cfb']:
        if len(seen) >= count:
            break
        if tm['t'] in seen:
            continue
        miss = [n for n, t, r in tm['s'] if r in ('OC', 'DC', 'STC') and not hist['careers'].get(n)]
        if not miss:
            continue
        seen.add(tm['t'])
        n, host = miss[0], SITES.get(tm['t'])
        links = cfb_links(S, host) if host else []
        url = next((l for l in links if name_match(n, l.rstrip('/').split('/')[-2] if re.search(r'/\d+/?$', l) else l.rstrip('/').split('/')[-1])), None)
        line = f'{tm["t"]} | {n} | host {host} | {len(links)} links | url {url}'
        if url:
            h = fetch(S, url)
            car, how = from_bio_html(h, teams, n) if h else ([], 'no html')
            line += f' | html {len(h)} | parsed {len(car)} via {how}'
            slug = re.sub(r'[^a-z0-9]+', '-', n.lower())
            (out / f'{slug}.html').write_text(h[:400000])
        else:
            line += ' | slugs: ' + ', '.join(l.rstrip('/').split('/')[-2] for l in links[:8])
        report.append(line)
        log(line)
    (out / 'report.txt').write_text('\n'.join(report) + '\n')


def test(d):
    data = json.loads((ROOT / 'coaching-staffs.json').read_text())
    hist = json.loads((ROOT / 'coaching-history.json').read_text())
    teams = Teams(data, hist)
    for f in sorted(pathlib.Path(d).glob('*.html')):
        h = f.read_text(errors='ignore')
        try:
            h = h.encode('latin-1').decode('utf-8')     # saved with the wrong encoding
        except Exception:
            pass
        nm = NAMES.get(f.name, '')
        car, how = (from_grok_html(h, teams, nm), 'grok') if f.name.startswith('grok') else from_bio_html(h, teams, nm)
        print(f'== {f.name} [{how}] {len(car)}')
        for c in car:
            print('   ', c)


if __name__ == '__main__':
    if '--test' in sys.argv:
        test(sys.argv[sys.argv.index('--test') + 1])
    elif '--sample' in sys.argv:
        sample(int(sys.argv[sys.argv.index('--sample') + 1]))
    else:
        main()
