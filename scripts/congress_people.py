"""Members, committees, ZIP-to-district lookup, House floor schedule, introduced-bill counts.

  Members + committees  https://unitedstates.github.io/congress-legislators/  (public domain, built from
                        official House/Senate/Bioguide records; keyed by bioguide ID)
  ZIP -> district       U.S. Census Bureau ZCTA-to-congressional-district relationship file
  House floor           https://docs.house.gov/floor/  (Majority Leader's weekly schedule)
  Introduced counts     https://www.govinfo.gov/bulkdata/BILLSTATUS/{congress}/{type}  (GPO listing)
"""
import datetime as dt
import json
import re
import time
import xml.etree.ElementTree as ET

from congress_core import fetch, txt, parse_bill_id, TYPE_LABEL

LEG = 'https://unitedstates.github.io/congress-legislators'
FIPS = {'01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', '10': 'DE', '11': 'DC',
        '12': 'FL', '13': 'GA', '15': 'HI', '16': 'ID', '17': 'IL', '18': 'IN', '19': 'IA', '20': 'KS', '21': 'KY',
        '22': 'LA', '23': 'ME', '24': 'MD', '25': 'MA', '26': 'MI', '27': 'MN', '28': 'MS', '29': 'MO', '30': 'MT',
        '31': 'NE', '32': 'NV', '33': 'NH', '34': 'NJ', '35': 'NM', '36': 'NY', '37': 'NC', '38': 'ND', '39': 'OH',
        '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI', '45': 'SC', '46': 'SD', '47': 'TN', '48': 'TX', '49': 'UT',
        '50': 'VT', '51': 'VA', '53': 'WA', '54': 'WV', '55': 'WI', '56': 'WY', '60': 'AS', '66': 'GU', '69': 'MP',
        '72': 'PR', '78': 'VI'}
PARTY_SHORT = {'Republican': 'R', 'Democrat': 'D', 'Democratic': 'D', 'Independent': 'I', 'Libertarian': 'L'}


def load_legislators(need_historical):
    """bioguide -> legislator dict, LIS id -> bioguide, and the set of current members."""
    people, current = [], set()
    for f in ['legislators-current.json'] + (['legislators-historical.json'] if need_historical else []):
        raw = fetch(f'{LEG}/{f}', accept='application/json')
        if raw:
            got = json.loads(raw)
            if f == 'legislators-current.json':
                current = {(p.get('id') or {}).get('bioguide') for p in got}
            people += got
    by_id, lis = {}, {}
    for p in people:
        bid = (p.get('id') or {}).get('bioguide')
        if not bid:
            continue
        by_id[bid] = p
        if p['id'].get('lis'):
            lis[p['id']['lis']] = bid
    return by_id, lis, current


def load_committees():
    raw_c = fetch(f'{LEG}/committees-current.json', accept='application/json')
    raw_m = fetch(f'{LEG}/committee-membership-current.json', accept='application/json')
    if not raw_c or not raw_m:
        return {}
    names = {}
    for c in json.loads(raw_c):
        names[c['thomas_id']] = (c['name'], None)
        for s in c.get('subcommittees', []) or []:
            names[c['thomas_id'] + s['thomas_id']] = (s['name'], c['thomas_id'])
    out = {}
    for code, members in json.loads(raw_m).items():
        if code not in names:
            continue
        name, parent = names[code]
        for m in members:
            bid = m.get('bioguide')
            if not bid:
                continue
            entry = out.setdefault(bid, {})
            top = parent or code
            c = entry.setdefault(top, {'name': names.get(top, (name,))[0], 'title': '', 'subcommittees': []})
            if parent:
                c['subcommittees'].append(name + (f" ({m['title']})" if m.get('title') else ''))
            else:
                c['title'] = m.get('title', '') or ''
                c['rank'] = m.get('rank')
    return {bid: list(v.values()) for bid, v in out.items()}


def term_for(person, start, end, chamber=None):
    """The term overlapping [start, end] (ISO dates), preferring the given chamber."""
    best = None
    for t in person.get('terms', []):
        if t.get('start', '') <= end and t.get('end', '9999') >= start:
            if chamber and {'rep': 'House', 'sen': 'Senate'}.get(t.get('type')) != chamber:
                best = best or t
                continue
            best = t
    return best


def first_served(person, chamber):
    typ = {'House': 'rep', 'Senate': 'sen'}.get(chamber)
    starts = [t['start'] for t in person.get('terms', []) if t.get('type') == typ and t.get('start')]
    return min(starts)[:4] if starts else ''


def display_name(person, fallback):
    n = person.get('name', {}) if person else {}
    return n.get('official_full') or ' '.join(x for x in (n.get('first'), n.get('last')) if x) or fallback


# ---------------------------------------------------------------- ZIP -> congressional district
ZIP_URLS = [
    ('https://www2.census.gov/geo/docs/maps-data/data/rel2020/cd-sld/tab20_cd11920_zcta520_natl.txt',
     '119th Congress districts'),
    ('https://www2.census.gov/geo/docs/maps-data/data/rel2020/cd-sld/tab20_cd11820_zcta520_natl.txt',
     '118th Congress districts (Alabama, Georgia, Louisiana, New York and North Carolina redrew lines for 2025)'),
]


def build_zip_map(out_dir, log):
    for url, label in ZIP_URLS:
        try:
            raw = fetch(url, accept='text/plain')
        except Exception as e:
            log.error('zip', f'{url}: {e}')
            continue
        if not raw or b'|' not in raw[:500]:
            continue
        lines = raw.decode('utf-8-sig', 'replace').splitlines()
        head = lines[0].split('|')
        try:
            i_cd = next(i for i, h in enumerate(head) if h.startswith('GEOID_CD'))
            i_z = next(i for i, h in enumerate(head) if h.startswith('GEOID_ZCTA5'))
            i_area = next(i for i, h in enumerate(head) if h == 'AREALAND_PART')
        except StopIteration:
            log.error('zip', f'unexpected columns in {url}')
            continue
        parts = {}
        for ln in lines[1:]:
            f = ln.split('|')
            if len(f) <= max(i_cd, i_z, i_area):
                continue
            z, cd = f[i_z].strip(), f[i_cd].strip()
            if len(z) != 5 or len(cd) != 4 or cd[:2] not in FIPS or cd[2:] == 'ZZ':
                continue
            area = int(f[i_area] or 0)
            parts.setdefault(z, {})
            parts[z][cd] = parts[z].get(cd, 0) + area
        if not parts:
            continue
        out_dir.mkdir(parents=True, exist_ok=True)
        buckets = {}
        for z, cds in parts.items():
            tot = sum(cds.values()) or 1
            rows = sorted(([FIPS[cd[:2]], int(cd[2:]) if cd[2:].isdigit() else 0, round(a / tot, 3)]
                           for cd, a in cds.items()), key=lambda r: -r[2])
            buckets.setdefault(z[:3], {})[z] = rows
        for k, v in buckets.items():
            (out_dir / f'{k}.json').write_text(json.dumps(v, separators=(',', ':'), sort_keys=True))
        (out_dir / 'meta.json').write_text(json.dumps({
            'source': url, 'label': label, 'built': dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).isoformat(timespec='minutes') + 'Z',
            'zips': len(parts), 'note': 'ZIP Code Tabulation Areas (ZCTAs) approximate USPS ZIP codes. '
                                        'Share = share of the ZIP area\'s land in each district.'}, indent=1))
        return label
    return None


# ---------------------------------------------------------------- House floor schedule (this week)
def fetch_floor(today, log):
    monday = today - dt.timedelta(days=today.weekday())
    for d in (monday, monday + dt.timedelta(days=7)):
        ds = d.strftime('%Y%m%d')
        url = f'https://docs.house.gov/floor/Download.aspx?file=/billsthisweek/{ds}/{ds}.xml'
        try:
            raw = fetch(url, accept='application/xml')
        except Exception as e:
            log.error('floor', f'{ds}: {e}')
            continue
        if not raw or b'<' not in raw[:100]:
            continue
        try:
            root = ET.fromstring(raw)
        except ET.ParseError:
            continue
        items = []
        for it in root.iter('floor-item'):
            legis = txt(it, 'legis-num')
            title = re.sub(r'\s+', ' ', txt(it, 'floor-text'))
            if not legis and not title:
                continue
            cat = ''
            items.append({'legis': legis, 'title': title, 'bill': ''.join(map(str, parse_bill_id(legis) or ())),
                          'category': cat})
        for cat_el in root.iter('category'):
            ctype = cat_el.get('type', '')
            for it in cat_el.iter('floor-item'):
                legis = txt(it, 'legis-num')
                for x in items:
                    if x['legis'] == legis and not x['category']:
                        x['category'] = ctype
        if items:
            return {'available': True, 'week': d.isoformat(), 'source': f'https://docs.house.gov/floor/Default.aspx?date={d.isoformat()}',
                    'xml': url, 'items': items[:60]}
    return {'available': False}


# ---------------------------------------------------------------- introduced bills (counts + newest)
def introduced_counts(congress, log):
    counts, newest = {}, {}
    for t in TYPE_LABEL:
        try:
            raw = fetch(f'https://www.govinfo.gov/bulkdata/json/BILLSTATUS/{congress}/{t}', accept='application/json')
        except Exception as e:
            log.error('govinfo', f'listing {t}: {e}')
            continue
        if not raw:
            continue
        nums = {int(m) for m in re.findall(rf'BILLSTATUS-{congress}{t}(\d+)\.xml'.encode(), raw)}
        counts[t] = len(nums)
        newest[t] = sorted(nums)[-8:]
        time.sleep(0.2)
    return counts, newest
