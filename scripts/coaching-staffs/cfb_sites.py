"""Full FBS coaching staffs from each school's official athletics site.

For every school in cfb/teams.txt, read <site>/sports/football/coaches (the staff directory every
Sidearm / WMT athletics site has), keep the on-field coaching staff (coaches, coordinators, analysts,
quality control, graduate assistants, strength staff) and drop operations / recruiting / medical / media.

A school's file is only replaced when the page reads cleanly: at least 8 coaches and a head coach.
Otherwise the existing file (Wikipedia head coach + coordinators) is kept and the school is logged.
Head coach changes from overrides.json (carousel moves the school site hasn't posted yet) still win.

Writes cfb/raw/<School>.txt and cfb/sites-log.txt. Runs in GitHub Actions; run build.py afterwards.
"""
import datetime as dt
import json
import pathlib
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import requests
from bs4 import BeautifulSoup

HERE = pathlib.Path(__file__).parent
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.9'}

DIAG = {}
SITES = {
    'Army Black Knights': 'goarmywestpoint.com', 'Charlotte 49ers': 'charlotte49ers.com', 'East Carolina Pirates': 'ecupirates.com',
    'Florida Atlantic Owls': 'fausports.com', 'Memphis Tigers': 'gotigersgo.com', 'Navy Midshipmen': 'navysports.com',
    'North Texas Mean Green': 'meangreensports.com', 'Rice Owls': 'riceowls.com', 'South Florida Bulls': 'gousfbulls.com',
    'Temple Owls': 'owlsports.com', 'Tulane Green Wave': 'tulanegreenwave.com', 'Tulsa Golden Hurricane': 'tulsahurricane.com',
    'UAB Blazers': 'uabsports.com', 'UTSA Roadrunners': 'goutsa.com',
    'Boston College Eagles': 'bceagles.com', 'California Golden Bears': 'calbears.com', 'Clemson Tigers': 'clemsontigers.com',
    'Duke Blue Devils': 'goduke.com', 'Florida State Seminoles': 'seminoles.com', 'Georgia Tech Yellow Jackets': 'ramblinwreck.com',
    'Louisville Cardinals': 'gocards.com', 'Miami Hurricanes': 'miamihurricanes.com', 'North Carolina Tar Heels': 'goheels.com',
    'NC State Wolfpack': 'gopack.com', 'Pittsburgh Panthers': 'pittsburghpanthers.com', 'SMU Mustangs': 'smumustangs.com',
    'Stanford Cardinal': 'gostanford.com', 'Syracuse Orange': 'cuse.com', 'Virginia Cavaliers': 'virginiasports.com',
    'Virginia Tech Hokies': 'hokiesports.com', 'Wake Forest Demon Deacons': 'godeacs.com',
    'Arizona Wildcats': 'arizonawildcats.com', 'Arizona State Sun Devils': 'thesundevils.com', 'Baylor Bears': 'baylorbears.com',
    'BYU Cougars': 'byucougars.com', 'Cincinnati Bearcats': 'gobearcats.com', 'Colorado Buffaloes': 'cubuffs.com',
    'Houston Cougars': 'uhcougars.com', 'Iowa State Cyclones': 'cyclones.com', 'Kansas Jayhawks': 'kuathletics.com',
    'Kansas State Wildcats': 'kstatesports.com', 'Oklahoma State Cowboys': 'okstate.com', 'TCU Horned Frogs': 'gofrogs.com',
    'Texas Tech Red Raiders': 'texastech.com', 'UCF Knights': 'ucfknights.com', 'Utah Utes': 'utahutes.com',
    'West Virginia Mountaineers': 'wvusports.com',
    'Illinois Fighting Illini': 'fightingillini.com', 'Indiana Hoosiers': 'iuhoosiers.com', 'Iowa Hawkeyes': 'hawkeyesports.com',
    'Maryland Terrapins': 'umterps.com', 'Michigan Wolverines': 'mgoblue.com', 'Michigan State Spartans': 'msuspartans.com',
    'Minnesota Golden Gophers': 'gophersports.com', 'Nebraska Cornhuskers': 'huskers.com', 'Northwestern Wildcats': 'nusports.com',
    'Ohio State Buckeyes': 'ohiostatebuckeyes.com', 'Oregon Ducks': 'goducks.com', 'Penn State Nittany Lions': 'gopsusports.com',
    'Purdue Boilermakers': 'purduesports.com', 'Rutgers Scarlet Knights': 'scarletknights.com', 'UCLA Bruins': 'uclabruins.com',
    'USC Trojans': 'usctrojans.com', 'Washington Huskies': 'gohuskies.com', 'Wisconsin Badgers': 'uwbadgers.com',
    "Delaware Fightin' Blue Hens": 'bluehens.com', 'FIU Panthers': 'fiusports.com', 'Jacksonville State Gamecocks': 'jsugamecocksports.com',
    'Kennesaw State Owls': 'ksuowls.com', 'Liberty Flames': 'libertyflames.com', 'Middle Tennessee Blue Raiders': 'goblueraiders.com',
    'Missouri State Bears': 'missouristatebears.com', 'New Mexico State Aggies': 'nmstatesports.com', 'Sam Houston Bearkats': 'gobearkats.com',
    'Western Kentucky Hilltoppers': 'wkusports.com',
    'Notre Dame Fighting Irish': 'fightingirish.com', 'UConn Huskies': 'uconnhuskies.com',
    'Akron Zips': 'gozips.com', 'Ball State Cardinals': 'ballstatesports.com', 'Bowling Green Falcons': 'bgsufalcons.com',
    'Buffalo Bulls': 'ubbulls.com', 'Central Michigan Chippewas': 'cmuchippewas.com', 'Eastern Michigan Eagles': 'emueagles.com',
    'Kent State Golden Flashes': 'kentstatesports.com', 'Miami RedHawks': 'miamiredhawks.com', 'Ohio Bobcats': 'ohiobobcats.com',
    'Sacramento State Hornets': 'hornetsports.com', 'Toledo Rockets': 'utrockets.com', 'UMass Minutemen': 'umassathletics.com',
    'Western Michigan Broncos': 'wmubroncos.com',
    'Air Force Falcons': 'goairforcefalcons.com', 'Hawaii Rainbow Warriors': 'hawaiiathletics.com', 'Nevada Wolf Pack': 'nevadawolfpack.com',
    'New Mexico Lobos': 'golobos.com', 'North Dakota State Bison': 'gobison.com', 'Northern Illinois Huskies': 'niuhuskies.com',
    'San Jose State Spartans': 'sjsuspartans.com', 'UNLV Rebels': 'unlvrebels.com', 'UTEP Miners': 'utepminers.com',
    'Wyoming Cowboys': 'gowyo.com', 'Boise State Broncos': 'broncosports.com', 'Colorado State Rams': 'csurams.com',
    'Fresno State Bulldogs': 'gobulldogs.com', 'Oregon State Beavers': 'osubeavers.com', 'San Diego State Aztecs': 'goaztecs.com',
    'Texas State Bobcats': 'txst.com', 'Utah State Aggies': 'utahstateaggies.com', 'Washington State Cougars': 'wsucougars.com',
    'Alabama Crimson Tide': 'rolltide.com', 'Arkansas Razorbacks': 'arkansasrazorbacks.com', 'Auburn Tigers': 'auburntigers.com',
    'Florida Gators': 'floridagators.com', 'Georgia Bulldogs': 'georgiadogs.com', 'Kentucky Wildcats': 'ukathletics.com',
    'LSU Tigers': 'lsusports.net', 'Mississippi State Bulldogs': 'hailstate.com', 'Missouri Tigers': 'mutigers.com',
    'Oklahoma Sooners': 'soonersports.com', 'Ole Miss Rebels': 'olemisssports.com', 'South Carolina Gamecocks': 'gamecocksonline.com',
    'Tennessee Volunteers': 'utsports.com', 'Texas Longhorns': 'texaslonghorns.com', 'Texas A&M Aggies': '12thman.com',
    'Vanderbilt Commodores': 'vucommodores.com',
    'Appalachian State Mountaineers': 'appstatesports.com', 'Arkansas State Red Wolves': 'astateredwolves.com',
    'Coastal Carolina Chanticleers': 'goccusports.com', 'Georgia Southern Eagles': 'gseagles.com', 'Georgia State Panthers': 'georgiastatesports.com',
    'James Madison Dukes': 'jmusports.com', "Louisiana Ragin' Cajuns": 'ragincajuns.com', 'Louisiana–Monroe Warhawks': 'ulmwarhawks.com',
    'Louisiana Tech Bulldogs': 'latechsports.com', 'Marshall Thundering Herd': 'herdzone.com', 'Old Dominion Monarchs': 'odusports.com',
    'South Alabama Jaguars': 'usajaguars.com', 'Southern Miss Golden Eagles': 'southernmiss.com', 'Troy Trojans': 'troytrojans.com',
}
# football pages only: the athletics-wide staff directory mixes in every sport's head coach
PATHS = ['/sports/football/coaches', '/sports/football/roster/coaches', '/sports/football/roster', '/sports/football/staff',
         '/sports/fball/coaches', '/sports/m-footbl/coaches', '/sports/football/roster/season/2026/staff',
         '/sports/football/roster/staff']

KEEP = re.compile(r'coach|coordinator|analyst|quality control|\bqc\b|graduate assistant|\bga\b|strength|conditioning|consultant|'
                  r'quarterbacks|running backs|wide receivers|receivers|tight ends|offensive line|defensive line|linebackers|'
                  r'cornerbacks|safeties|secondary|defensive backs|special teams|nickel|edge|outside linebackers|inside linebackers|'
                  r'defensive ends|defensive tackles|offensive tackles|chief of staff|offensive assistant|defensive assistant|'
                  r'senior advisor|senior adviser|assistant to the head coach|player development coach|pass rush|run game|pass game', re.I)
DROP = re.compile(r'operations|recruit|personnel|creative|video|equipment|trainer|athletic training|sports medicine|medicine|'
                  r'nutrition|dietitian|psycholog|mental|chaplain|communications|media|social|marketing|administrative|admin\.?\b|'
                  r'executive assistant|office|scouting|on-campus|camps|director of football|director of player|player personnel|'
                  r'general manager|\bgm\b|roster|compliance|academic|event|travel|facilities|community|branding|graphic|photograph|'
                  r'student assistant|student manager|intern\b|internship|equipment|scout|nil\b|revenue|collective|alumni|'
                  r'sport science|sports science|performance analyst|data|recovery|massage|physical therap|team physician|doctor', re.I)
NAME = re.compile(r"^[A-Z][A-Za-z'’.\-]+(?:\s+[A-Za-z'’.\-]+){1,4}$")


def clean(s):
    return re.sub(r'\s+', ' ', (s or '').replace('\xa0', ' ')).strip(' -–|,')


def good(name, title):
    name, title = clean(name), strip_sponsor(clean(title))
    if not name or not title or len(title) > 120 or not NAME.match(name) or len(name) > 40:
        return None
    if name.lower() in title.lower() or title.lower() in ('bio', 'full bio', 'view bio', 'email', 'phone'):
        return None
    if DROP.search(title) and not re.search(r'coach|coordinator|strength', title, re.I):
        return None
    if re.search(r'director', title, re.I) and not re.search(r'strength|conditioning|coach|coordinator', title, re.I):
        return None
    if not KEEP.search(title):
        return None
    return name, title


def from_json(html):
    """Sidearm 'nextgen' pages embed the staff as JSON: firstName / lastName / title."""
    out = []
    for m in re.finditer(r'\{[^{}]{0,800}?"(?:firstName|first_name|fname)"\s*:\s*"([^"]+)"[^{}]{0,400}?"(?:lastName|last_name|lname)"\s*:\s*"([^"]+)"[^{}]{0,1200}?\}', html):
        blob = m.group(0)
        t = re.search(r'"(?:title|position|staffTitle|jobTitle|staff_title|job_title|position_title)"\s*:\s*"([^"]+)"', blob)
        if t:
            out.append((f'{m.group(1)} {m.group(2)}', json.loads(f'"{t.group(1)}"')))
    return out


def from_html(html):
    soup = BeautifulSoup(html, 'html.parser')
    out = []
    # Sidearm nextgen / WMT person cards
    for card in soup.select('.s-person-card, .sidearm-roster-coach, .roster-card, .person-card, .coach-card, [class*="staff-card"], [class*="coach-card"]'):
        n = card.select_one('.s-person-details__personal-single-line, .sidearm-roster-coach-name, [class*="name"]')
        t = card.select_one('.s-person-details__position, .sidearm-roster-coach-title, [class*="title"], [class*="position"]')
        if n and t:
            out.append((n.get_text(' '), t.get_text(' ')))
    # Sidearm classic staff tables: name link + title cell
    for tr in soup.select('table tr'):
        cells = tr.find_all(['td', 'th'])
        if len(cells) < 2:
            continue
        a = tr.find('a', href=re.compile(r'coaches|staff|bio', re.I))
        name = clean(a.get_text(' ')) if a else clean(cells[0].get_text(' '))
        for c in cells:
            txt = clean(c.get_text(' '))
            if txt and txt != name and not re.search(r'@|\(\d{3}\)|\d{3}-\d{4}', txt):
                out.append((name, txt))
                break
    # any coach bio link: name = link text, title = nearby text in the same block
    for a in soup.find_all('a', href=re.compile(r'/(?:roster/)?coaches/[a-z0-9\-]+(?:/\d+)?/?$|/staff/[a-z0-9\-]+', re.I)):
        name = clean(a.get_text(' '))
        if not NAME.match(name or ''):
            continue
        box = a
        for _ in range(4):
            box = box.parent
            if box is None:
                break
            bits = [clean(x) for x in box.stripped_strings]
            bits = [b for b in bits if b and b != name and len(b) < 120]
            if bits:
                out.append((name, bits[0]))
                break
    return out


def parse(html):
    seen, rows = set(), []
    for n, t in from_json(html) + from_html(html):
        g = good(n, t)
        if g and g[0] not in seen:
            seen.add(g[0]); rows.append(g)
    return rows


def norm(n):
    return re.sub(r'[^a-z]', '', n.lower().replace(' jr', '').replace(' iii', '').replace(' ii', ''))


def known_names(team):
    head, rest = read_raw(HERE / 'cfb' / 'raw' / f'{team}.txt')
    k = {}
    for v in head.values():
        for p in v.split(' & '):
            p = p.replace(' (interim)', '').strip()
            if p and p not in ('-', 'VACANT'):
                k[norm(p)] = p
    for l in rest:
        if '|' in l:
            p = l.split('|')[0].strip(); k[norm(p)] = p
    return k


def fetch(team):
    dom = SITES.get(team)
    if not dom:
        return team, None, 'no site on file'
    known = known_names(team)
    best, note, diag = None, '', []
    for path in PATHS:
        url = f'https://{dom}{path}'
        try:
            r = requests.get(url, headers=UA, timeout=25)
        except Exception as e:
            note = f'{url}: {type(e).__name__}'; diag.append(note); continue
        if r.status_code != 200:
            note = f'{url}: HTTP {r.status_code}'; diag.append(note); continue
        h = r.text
        rows = parse(h)
        ov = sum(norm(n) in known for n, _ in rows)
        diag.append(f'{path} -> {r.url}: {len(h)} bytes, {len(rows)} rows, {ov} known, markers=' + ','.join(k for k in ('s-person-card', 'sidearm', '__NUXT', 'firstName', 'wmt', 'roster/coaches', '<table') if k in h))
        if len(rows) <= 70 and (not best or (ov, len(rows)) > (best[2], len(best[1]))):
            best = (url, rows, ov)
        if len(rows) >= 12 and ov >= 3:
            break
        time.sleep(0.5)
    DIAG[team] = diag
    if not best:
        return team, None, note or 'no usable page'
    return team, best, ''


def is_hc(t):
    t = t.lower()
    if re.search(r'assistant head|associate head|deputy head|head coach assistant|to the head coach|head coach for|head coach of (?:strength|staff)', t):
        return False
    return bool(re.search(r'\bhead (?:football )?coach\b', t))


ROLE_WORD = (r"(?:Head|Interim|Co-|Offensive|Defensive|Off\.|Def\.|Special|Quarterbacks?|Running|Wide|Tight|Linebackers?|Outside|Inside|"
             r"Cornerbacks?|Safeties|Safety|Secondary|Nickel|Edge|Pass|Run|Assistant|Associate|Senior|Chief|Quality|Graduate|Strength|"
             r"Director|Football|Analyst|General|Recruiting|Player|Tackles|Ends?|Receivers?)\b")


def strip_sponsor(t):
    """'J. Ira and Nicki Harris Family Head Football Coach' -> 'Head Football Coach' (each '/' or ',' part)."""
    parts = re.split(r'(\s*[/,]\s*)', t)
    out = []
    for p in parts:
        m = re.search(ROLE_WORD, p)
        if m and m.start() > 0:
            pre = p[:m.start()].strip()
            if len(pre.split()) >= 2 or re.search(r"Family|Endowed|Chair|'\d\d|\d{4}", pre):
                p = p[m.start():]
        out.append(p)
    return clean(''.join(out))


def coord(t, side):
    t = t.lower()
    pat = {'OC': r'offensive coordinator', 'DC': r'defensive coordinator', 'ST': r'special teams coordinator'}[side]
    return bool(re.search(pat, t)) and not re.search(r'assistant ' + pat + r'|' + pat + r' assistant|associate ' + pat, t)


def strip_coord(t):
    t = re.sub(r'(?i)\b(?:co-)?(?:offensive|defensive|special teams) coordinator\b|\b(?:interim\s+)?head (?:football )?coach\b', '', t)
    return clean(re.sub(r'^(?:[\s/&,]|and\b)+|(?:[\s/&,]|\band)+$', '', t))


def read_raw(f):
    head, rest = {}, []
    if f.exists():
        for l in f.read_text().splitlines():
            m = re.match(r'^(HC|OC|DC|ST):\s*(.*)$', l)
            if m:
                head[m.group(1)] = m.group(2).strip()
            elif l.strip():
                rest.append(l)
    return head, rest


def main():
    teams = [l.split('|')[0] for l in (HERE / 'cfb' / 'teams.txt').read_text().splitlines()]
    only = set(sys.argv[1:])
    if only:
        teams = [t for t in teams if t in only]
    ov = json.loads((HERE / 'overrides.json').read_text())
    with ThreadPoolExecutor(8) as ex:
        results = list(ex.map(fetch, teams))
    log, updated = [], 0
    for team, best, note in results:
        f = HERE / 'cfb' / 'raw' / f'{team}.txt'
        head, rest = read_raw(f)
        if not best:
            log.append(f'KEPT  {team}: {note}'); continue
        url, rows, ov_n = best
        known = known_names(team)
        rows = [(known.get(norm(n), n), t) for n, t in rows]          # keep the spelling the rest of the data uses
        hcs = [n for n, t in rows if is_hc(t)]
        old_hc = head.get('HC', '').replace(' (interim)', '')
        if not hcs and old_hc and any(norm(n) == norm(old_hc) for n, _ in rows):
            hcs = [old_hc]
        need = min(2, len(known))
        if len(rows) < 8 or not hcs:
            log.append(f'KEPT  {team}: only {len(rows)} coaches read{"" if hcs else ", no head coach"} at {url}'); continue
        if ov_n < need:
            log.append(f'KEPT  {team}: page at {url} lists none of the coaches we know are there ({ov_n} of {len(known)}); not trusted'); continue
        if old_hc not in ('', '-', 'VACANT') and norm(hcs[0]) != norm(old_hc) and ov_n < 3:
            log.append(f'KEPT  {team}: site says head coach is {hcs[0]}, we have {old_hc}, too few other matches to trust it'); continue
        new = {}
        o = ov.get(team, {}).get('HC')
        if head.get('HC') == 'VACANT' or o:
            new['HC'] = head.get('HC') or o['name']          # carousel move or open job the site hasn't posted
            drop = {n for n in hcs if n != new['HC']}
        else:
            new['HC'] = ' & '.join(hcs[:1]); drop = set()
            if '(interim)' in head.get('HC', '') or any(re.match(r'(?i)interim', t) for n, t in rows if n in hcs):
                new['HC'] += ' (interim)'
        for k in ('OC', 'DC', 'ST'):
            ppl = [n for n, t in rows if coord(t, k) and n not in drop]
            new[k] = ' & '.join(ppl) if ppl else (head.get(k) or '-')
        header_people = {p.replace(' (interim)', '') for v in new.values() for p in v.split(' & ')}
        lines = []
        for n, t in rows:
            if n in drop:
                continue
            if n in header_people:
                t = strip_coord(t)
                if not t or not KEEP.search(t):
                    continue
            lines.append(f'{n} | {t}')
        f.write_text('\n'.join(f'{k}: {new.get(k) or "-"}' for k in ('HC', 'OC', 'DC', 'ST')) + '\n' + '\n'.join(lines) + '\n')
        updated += 1
        if head.get('HC', '').replace(' (interim)', '') != new['HC'].replace(' (interim)', ''):
            log.append(f'HC    {team}: {head.get("HC")} -> {new["HC"]} (school site; check)')
        log.append(f'OK    {team}: {len(rows)} coaches from {url}')
    log.sort()
    dbg = []
    for team, best, note in results:
        if any(l.startswith('KEPT') and team in l for l in log):
            dbg.append(f'## {team}\n' + '\n'.join(DIAG.get(team, [])) + ('\n' + '\n'.join(f'  {n} | {t}' for n, t in best[1][:25]) if best else ''))
    (HERE / 'cfb' / 'sites-debug.txt').write_text('\n'.join(dbg) + '\n')
    (HERE / 'cfb' / 'sites-log.txt').write_text(
        f'{dt.datetime.utcnow():%Y-%m-%d %H:%M} UTC: {updated} of {len(teams)} schools updated from official sites\n' + '\n'.join(log) + '\n')
    print(f'{updated} of {len(teams)} updated'); print('\n'.join(l for l in log if not l.startswith('OK')))


if __name__ == '__main__':
    main()
