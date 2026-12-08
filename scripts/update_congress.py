"""Congress Tracker data updater.

Finds every bill or resolution that got a House or Senate floor vote in the current
Congress, then pulls the bill's details and its official Congressional Research
Service (CRS) summary from the Congress.gov API.

Sources (all official, all free):
  House votes   https://clerk.house.gov/evs/{year}/roll{NNN}.xml
  Senate votes  https://www.senate.gov/legislative/LIS/roll_call_lists/vote_menu_{congress}_{session}.xml
                https://www.senate.gov/legislative/LIS/roll_call_votes/vote{c}{s}/vote_{c}_{s}_{NNNNN}.xml
  Bills + CRS   https://api.congress.gov/v3/bill/...   (needs CONGRESS_API_KEY)

Writes:
  congress/index.json         list of every voted bill (what the main page loads)
  congress/bill/{id}.json     full detail for one bill (what the bill page loads)
  congress/state.json         where the last run left off

Runs in GitHub Actions (see .github/workflows/update-congress.yml). Stdlib only.
"""
import datetime as dt
import html
import json
import os
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'congress'
BILL_DIR = OUT / 'bill'
STATE_FILE = OUT / 'state.json'
API = 'https://api.congress.gov/v3'
API_KEY = os.environ.get('CONGRESS_API_KEY', '').strip()
UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/124.0 Safari/537.36 sethmitzel.com-congress-tracker')

TYPE_LABEL = {
    'hr': 'H.R.', 's': 'S.', 'hjres': 'H.J.Res.', 'sjres': 'S.J.Res.',
    'hconres': 'H.Con.Res.', 'sconres': 'S.Con.Res.', 'hres': 'H.Res.', 'sres': 'S.Res.',
}
TYPE_KIND = {
    'hr': 'Bill', 's': 'Bill', 'hjres': 'Joint Resolution', 'sjres': 'Joint Resolution',
    'hconres': 'Concurrent Resolution', 'sconres': 'Concurrent Resolution',
    'hres': 'Simple Resolution', 'sres': 'Simple Resolution',
}
BILL_RE = re.compile(r'^(HCONRES|HJRES|HRES|HR|SCONRES|SJRES|SRES|S)(\d+)$')
PARTY_NAME = {'R': 'Republican', 'D': 'Democrat', 'I': 'Independent', 'ID': 'Independent'}


# ---------------------------------------------------------------- helpers
def congress_for(year):
    return (year - 1787) // 2


def parse_bill_id(raw):
    """'H R 30', 'H.R. 30', 'S.J.Res. 11', 'H CON RES 14' -> ('hr', 30)."""
    if not raw:
        return None
    s = re.sub(r'[^A-Za-z0-9]', '', raw).upper()
    m = BILL_RE.match(s)
    if not m:
        return None
    return m.group(1).lower(), int(m.group(2))


def bill_key(t, n):
    return f'{t}{n}'


def fetch(url, *, tries=3, accept='*/*'):
    """GET a URL; returns bytes, or None on a 404."""
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': accept})
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            last = e
            if e.code == 429:
                time.sleep(30 * (i + 1))
                continue
        except Exception as e:  # network blip
            last = e
        time.sleep(2 * (i + 1))
    raise RuntimeError(f'fetch failed: {url.split("api_key=")[0]} ({last})')


def api(path, **params):
    if not API_KEY:
        return None
    params = {'format': 'json', 'api_key': API_KEY, **params}
    qs = '&'.join(f'{k}={v}' for k, v in params.items())
    raw = fetch(f'{API}{path}?{qs}', accept='application/json')
    time.sleep(0.25)  # stay far under 5,000 requests/hour
    return json.loads(raw) if raw else None


def txt(el, path, default=''):
    if el is None:
        return default
    f = el.find(path)
    return (f.text or '').strip() if f is not None and f.text else default


def load_json(p, default):
    try:
        return json.loads(p.read_text())
    except Exception:
        return default


def iso(d):
    return d.isoformat(timespec='minutes') if isinstance(d, dt.datetime) else d


# ---------------------------------------------------------------- votes
def parse_house_roll(xml_bytes):
    root = ET.fromstring(xml_bytes)
    meta = root.find('vote-metadata')
    bill = parse_bill_id(txt(meta, 'legis-num'))
    if not bill:
        return None
    date_s = txt(meta, 'action-date')
    time_s = txt(meta, 'action-time')
    try:
        when = dt.datetime.strptime(f'{date_s} {time_s}', '%d-%b-%Y %I:%M %p')
    except ValueError:
        when = dt.datetime.strptime(date_s, '%d-%b-%Y')
    parties = []
    for p in meta.findall('vote-totals/totals-by-party'):
        name = txt(p, 'party')
        yea = txt(p, 'yea-total') or txt(p, 'aye-total') or '0'
        nay = txt(p, 'nay-total') or txt(p, 'no-total') or '0'
        parties.append({
            'party': 'Democrat' if name.startswith('Democrat') else name,
            'yea': int(yea), 'nay': int(nay),
            'present': int(txt(p, 'present-total') or 0),
            'notVoting': int(txt(p, 'not-voting-total') or 0),
        })
    tot = meta.find('vote-totals/totals-by-vote')
    total = {
        'yea': int(txt(tot, 'yea-total') or txt(tot, 'aye-total') or 0),
        'nay': int(txt(tot, 'nay-total') or txt(tot, 'no-total') or 0),
        'present': int(txt(tot, 'present-total') or 0),
        'notVoting': int(txt(tot, 'not-voting-total') or 0),
    } if tot is not None else sum_parties(parties)
    roll = int(txt(meta, 'rollcall-num'))
    return {
        'bill': bill,
        'chamber': 'House',
        'session': int(txt(meta, 'session')[:1] or 1),
        'roll': roll,
        'date': iso(when),
        'question': txt(meta, 'vote-question'),
        'result': txt(meta, 'vote-result'),
        'voteType': txt(meta, 'vote-type').title(),
        'desc': txt(meta, 'vote-desc'),
        'parties': order_parties(parties),
        'total': total,
        'source': f'https://clerk.house.gov/Votes/{when.year}{roll:03d}',
    }


def sum_parties(parties):
    out = {'yea': 0, 'nay': 0, 'present': 0, 'notVoting': 0}
    for p in parties:
        for k in out:
            out[k] += p[k]
    return out


def order_parties(parties):
    rank = {'Republican': 0, 'Democrat': 1, 'Independent': 2}
    return sorted(parties, key=lambda p: rank.get(p['party'], 9))


def house_votes(year, start_after, max_misses=3):
    """Walk roll001, roll002 ... until several in a row are missing."""
    found, n, misses, last = [], start_after + 1, 0, start_after
    while misses < max_misses:
        try:
            raw = fetch(f'https://clerk.house.gov/evs/{year}/roll{n:03d}.xml')
        except Exception as e:
            print(f'  ! house {year} roll {n}: {e} (will retry next run)')
            break
        if raw is None or b'<rollcall-vote' not in raw[:2000]:
            misses += 1  # 404, or the Clerk's "not found" HTML page
        else:
            misses, last = 0, n
            try:
                v = parse_house_roll(raw)
            except Exception as e:
                print(f'  ! house {year} roll {n}: {e}')
                v = None
            if v:
                found.append(v)
        n += 1
        time.sleep(0.15)
    return found, last


def parse_senate_menu(xml_bytes):
    root = ET.fromstring(xml_bytes)
    out = []
    for v in root.iter('vote'):
        num = txt(v, 'vote_number')
        if not num.isdigit():
            continue
        out.append({'num': int(num), 'issue': txt(v, 'issue'), 'title': txt(v, 'title'),
                    'question': txt(v, 'question'), 'result': txt(v, 'result'),
                    'date': txt(v, 'vote_date'),
                    'yeas': txt(v, 'vote_tally/yeas'), 'nays': txt(v, 'vote_tally/nays')})
    return out


def parse_senate_vote(xml_bytes, congress, session, num):
    root = ET.fromstring(xml_bytes)
    doc = root.find('document')
    bill = None
    if doc is not None:
        bill = parse_bill_id(f"{txt(doc, 'document_type')}{txt(doc, 'document_number')}")
    if not bill:
        return None
    date_s = re.sub(r'\s+', ' ', txt(root, 'vote_date'))
    when = None
    for fmt in ('%B %d, %Y, %I:%M %p', '%B %d, %Y'):
        try:
            when = dt.datetime.strptime(date_s, fmt)
            break
        except ValueError:
            pass
    tally = {}
    for m in root.findall('members/member'):
        party = PARTY_NAME.get(txt(m, 'party'), txt(m, 'party') or 'Other')
        cast = txt(m, 'vote_cast').lower()
        t = tally.setdefault(party, {'party': party, 'yea': 0, 'nay': 0, 'present': 0, 'notVoting': 0})
        if cast in ('yea', 'guilty'):
            t['yea'] += 1
        elif cast in ('nay', 'not guilty'):
            t['nay'] += 1
        elif cast.startswith('present'):
            t['present'] += 1
        else:
            t['notVoting'] += 1
    parties = order_parties(list(tally.values()))
    question = txt(root, 'vote_question_text') or txt(root, 'question')
    question = re.sub(r'\s*\([^()]*\d+\s*\)\s*$', '', question)
    return {
        'bill': bill,
        'chamber': 'Senate',
        'session': session,
        'roll': num,
        'date': iso(when) if when else '',
        'question': question,
        'result': txt(root, 'vote_result'),
        'voteType': '',
        'desc': txt(doc, 'document_short_title') or txt(doc, 'document_title'),
        'parties': parties,
        'total': sum_parties(parties) if parties else {
            'yea': int(txt(root, 'count/yeas') or 0), 'nay': int(txt(root, 'count/nays') or 0),
            'present': int(txt(root, 'count/present') or 0), 'notVoting': int(txt(root, 'count/absent') or 0)},
        'source': (f'https://www.senate.gov/legislative/LIS/roll_call_votes/vote{congress}{session}/'
                   f'vote_{congress}_{session}_{num:05d}.htm'),
    }


def senate_votes(congress, session, start_after):
    menu_raw = fetch(f'https://www.senate.gov/legislative/LIS/roll_call_lists/vote_menu_{congress}_{session}.xml')
    if menu_raw is None or b'<vote_summary' not in menu_raw[:3000]:
        print('  Senate vote list not available yet')
        return [], start_after
    menu = parse_senate_menu(menu_raw)
    found, last = [], start_after
    for item in sorted(menu, key=lambda x: x['num']):
        if item['num'] <= start_after:
            continue
        last = max(last, item['num'])
        if not parse_bill_id(item['issue']):
            continue  # nominations, amendments, motions
        try:
            raw = fetch(f'https://www.senate.gov/legislative/LIS/roll_call_votes/vote{congress}{session}/'
                        f'vote_{congress}_{session}_{item["num"]:05d}.xml')
        except Exception as e:
            print(f'  ! senate {session}-{item["num"]}: {e}')
            raw = None
        v = None
        if raw and b'<roll_call_vote' in raw[:3000]:
            try:
                v = parse_senate_vote(raw, congress, session, item['num'])
            except Exception as e:
                print(f'  ! senate {session}-{item["num"]}: {e}')
        if v is None:  # fall back to the menu line (totals only)
            b = parse_bill_id(item['issue'])
            v = {'bill': b, 'chamber': 'Senate', 'session': session, 'roll': item['num'], 'date': '',
                 'question': item['question'], 'result': item['result'], 'voteType': '',
                 'desc': item['title'], 'parties': [],
                 'total': {'yea': int(item['yeas'] or 0), 'nay': int(item['nays'] or 0), 'present': 0, 'notVoting': 0},
                 'source': ''}
            yr = 2 * congress + 1787 + session - 1
            try:
                v['date'] = dt.datetime.strptime(f"{item['date']}-{yr}", '%d-%b-%Y').isoformat(timespec='minutes')
            except ValueError:
                pass
        found.append(v)
        time.sleep(0.2)
    return found, last


# ---------------------------------------------------------------- CRS text -> summary + bullets
class _CRS(HTMLParser):
    """Collect paragraphs and list items from CRS summary HTML."""

    def __init__(self):
        super().__init__()
        self.blocks, self.buf, self.kind, self.bold, self.bold_only = [], [], None, 0, True

    def handle_starttag(self, tag, attrs):
        if tag in ('p', 'li', 'div'):
            self._flush()
            self.kind = 'li' if tag == 'li' else 'p'
            self.bold_only = True
        elif tag in ('b', 'strong'):
            self.bold += 1
        elif tag == 'br':
            self.buf.append(' ')

    def handle_endtag(self, tag):
        if tag in ('p', 'li', 'div'):
            self._flush()
        elif tag in ('b', 'strong'):
            self.bold = max(0, self.bold - 1)

    def handle_data(self, data):
        if data.strip() and not self.bold:
            self.bold_only = False
        self.buf.append(data)

    def _flush(self):
        t = re.sub(r'\s+', ' ', ''.join(self.buf)).strip()
        if t:
            self.blocks.append({'kind': self.kind or 'p', 'text': t, 'heading': self.bold_only})
        self.buf, self.kind, self.bold_only = [], None, True

    def close(self):
        super().close()
        self._flush()


ABBR = ['U.S.C.', 'U.S.', 'Sec.', 'sec.', 'e.g.', 'i.e.', 'etc.', 'No.', 'Nos.', 'Inc.', 'Co.', 'Corp.',
        'Dr.', 'Mr.', 'Mrs.', 'Ms.', 'Jr.', 'St.', 'Stat.', 'Pub.', 'L.', 'H.R.', 'S.', 'Res.', 'J.', 'Con.',
        'Jan.', 'Feb.', 'Mar.', 'Apr.', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.', 'v.', 'vs.', 'D.C.', 'P.L.']


def sentences(text):
    t = text
    for i, a in enumerate(ABBR):
        t = t.replace(a, a.replace('.', f'\u0000{i}\u0001'))
    parts = re.split(r'(?<=[.!?])\s+(?=[A-Z\(“"])', t)
    out = []
    for p in parts:
        p = re.sub(r'\u0000\d+\u0001', '.', p).strip()
        if p:
            out.append(p)
    return out


def crs_to_plain(html_text, short_title=''):
    """Returns (plain_summary, bullets, crs_heading)."""
    p = _CRS()
    p.feed(html_text or '')
    p.close()
    blocks = p.blocks
    heading = ''
    if blocks and blocks[0]['heading']:
        heading = blocks[0]['text'].rstrip('.')
        blocks = blocks[1:]
    body = [b for b in blocks if not b['heading']]
    if not body:
        return '', [], heading
    first = sentences(body[0]['text'])
    summary = ' '.join(first[:2]) if len(' '.join(first[:2])) <= 420 else first[0]
    used = 2 if summary != first[0] else 1
    bullets = []
    lis = [b['text'] for b in body if b['kind'] == 'li']
    if lis:
        rest = first[used:] + [s for b in body[1:] if b['kind'] == 'p' for s in sentences(b['text'])]
        bullets = rest[:4] + lis
    else:
        bullets = first[used:] + [s for b in body[1:] for s in sentences(b['text'])]
    clean = []
    for b in bullets:
        b = re.sub(r'^(Specifically|In addition|Additionally|Further|Also),\s+', '', b.strip()).rstrip(':').strip()
        if len(b) < 25 or b.lower().startswith(('specifically', 'among other things', 'in addition, the bill')) and len(b) < 60:
            continue
        b = b[0].upper() + b[1:]
        if not b.endswith(('.', '?', '!', ')', ';')):
            b += '.'
        if b not in clean:
            clean.append(b)
    return summary, clean[:10], heading


# ---------------------------------------------------------------- bill details
VERSION_NAME = {
    '00': 'Introduced', '07': 'Reported to House', '17': 'Reported to Senate', '35': 'Passed Senate',
    '36': 'Passed House', '49': 'Became public law', '53': 'Passed House, amended', '55': 'Passed Senate, amended',
    '77': 'Passed both chambers', '81': 'Conference report', '79': 'Vetoed',
}


def fetch_bill(congress, t, n):
    data = api(f'/bill/{congress}/{t}/{n}')
    if not data or 'bill' not in data:
        return None
    b = data['bill']
    sponsor = (b.get('sponsors') or [{}])[0]
    out = {
        'officialTitle': b.get('title', ''),
        'introduced': b.get('introducedDate', ''),
        'policyArea': (b.get('policyArea') or {}).get('name', ''),
        'sponsor': {
            'name': sponsor.get('fullName', ''),
            'party': sponsor.get('party', ''),
            'state': sponsor.get('state', ''),
        } if sponsor else None,
        'cosponsors': (b.get('cosponsors') or {}).get('count', 0),
        'latestAction': b.get('latestAction') or {},
        'laws': [f"{l.get('type', 'Public Law')} {l.get('number', '')}".strip() for l in (b.get('laws') or [])],
    }
    sums = api(f'/bill/{congress}/{t}/{n}/summaries')
    lst = (sums or {}).get('summaries') or []
    if lst:
        s = sorted(lst, key=lambda x: (x.get('actionDate', ''), x.get('updateDate', '')))[-1]
        plain, bullets, heading = crs_to_plain(s.get('text', ''))
        out['crs'] = {
            'summary': plain,
            'bullets': bullets,
            'heading': heading,
            'version': s.get('actionDesc') or VERSION_NAME.get(str(s.get('versionCode', '')), ''),
            'versionDate': s.get('actionDate', ''),
        }
    return out


# ---------------------------------------------------------------- status
PASS_WORDS = ('passage', 'agreeing to the resolution', 'agreeing to the conference report',
              'concur', 'joint resolution', 'the bill', 'the resolution', 'the concurrent resolution',
              'override', 'suspend the rules and pass', 'suspend the rules and agree')
CLOTURE = ('cloture', 'motion to proceed', 'motion to table', 'motion to recommit', 'previous question',
           'motion to discharge', 'point of order', 'waive')


def is_final_vote(q):
    q = q.lower()
    if any(w in q for w in CLOTURE):
        return False
    return any(w in q for w in PASS_WORDS)


def passed(result):
    r = result.lower()
    return any(w in r for w in ('passed', 'agreed to', 'concurred', 'sustained', 'override')) and 'not' not in r


def status_for(bill, votes, info):
    la = ((info or {}).get('latestAction') or {}).get('text', '').lower()
    if (info or {}).get('laws') or 'became public law' in la or 'signed by president' in la:
        return 'Became Law'
    if 'vetoed' in la or 'veto message' in la:
        return 'Vetoed'
    if 'presented to president' in la:
        return 'Sent to President'
    t = bill[0]
    finals = [v for v in votes if is_final_vote(v['question'])]
    house_pass = any(v['chamber'] == 'House' and passed(v['result']) for v in finals)
    senate_pass = any(v['chamber'] == 'Senate' and passed(v['result']) for v in finals)
    if t in ('hres', 'sres'):
        if house_pass or senate_pass:
            return 'Adopted'
    if t in ('hconres', 'sconres') and house_pass and senate_pass:
        return 'Adopted'
    if house_pass and senate_pass:
        return 'Passed Congress'
    if house_pass:
        return 'Passed House'
    if senate_pass:
        return 'Passed Senate'
    if finals and not passed(finals[-1]['result']):
        return 'Failed'
    return 'Pending'


def headline_vote(votes):
    finals = [v for v in votes if is_final_vote(v['question'])]
    pick = finals or votes
    return sorted(pick, key=lambda v: v['date'])[-1]


RULE_RE = re.compile(r'^providing for (the )?consideration of', re.I)


def build_record(key, bill, votes, info):
    t, n = bill
    title = ''
    crs = (info or {}).get('crs') or {}
    if crs.get('heading') and not RULE_RE.match(crs['heading']):
        title = crs['heading']
    descs = [v['desc'] for v in sorted(votes, key=lambda v: v['date']) if v.get('desc')]
    if not title and descs:
        title = descs[-1]
    official = (info or {}).get('officialTitle', '')
    if not title:
        title = official or f'{TYPE_LABEL[t]} {n}'
    is_rule = t == 'hres' and bool(RULE_RE.match(official or title))
    hv = headline_vote(votes)
    return {
        'id': key,
        'congress': CONGRESS,
        'type': t,
        'number': n,
        'label': f'{TYPE_LABEL[t]} {n}',
        'kind': 'House Rule' if is_rule else TYPE_KIND[t],
        'title': title.strip(),
        'officialTitle': official,
        'summary': crs.get('summary', ''),
        'bullets': crs.get('bullets', []),
        'summaryVersion': crs.get('version', ''),
        'summaryDate': crs.get('versionDate', ''),
        'hasSummary': bool(crs.get('summary')),
        'status': status_for(bill, votes, info),
        'policyArea': (info or {}).get('policyArea', ''),
        'sponsor': (info or {}).get('sponsor'),
        'cosponsors': (info or {}).get('cosponsors', 0),
        'introduced': (info or {}).get('introduced', ''),
        'latestAction': (info or {}).get('latestAction') or {},
        'laws': (info or {}).get('laws', []),
        'lastVote': hv['date'],
        'headline': {k: hv[k] for k in ('chamber', 'roll', 'date', 'question', 'result', 'parties', 'total')},
        'voteCount': len(votes),
        'chambers': sorted({v['chamber'] for v in votes}),
        'votes': sorted(votes, key=lambda v: v['date'], reverse=True),
        'congressUrl': f'https://www.congress.gov/bill/{CONGRESS}th-congress/'
                       f'{CG_PATH[t]}/{n}',
        'infoFetched': (info or {}).get('_fetched', ''),
    }


CG_PATH = {'hr': 'house-bill', 's': 'senate-bill', 'hjres': 'house-joint-resolution',
           'sjres': 'senate-joint-resolution', 'hconres': 'house-concurrent-resolution',
           'sconres': 'senate-concurrent-resolution', 'hres': 'house-resolution', 'sres': 'senate-resolution'}

INDEX_FIELDS = ('id', 'label', 'type', 'number', 'kind', 'title', 'summary', 'hasSummary', 'status',
                'policyArea', 'lastVote', 'headline', 'voteCount', 'chambers', 'sponsor')


# ---------------------------------------------------------------- main
def main():
    global CONGRESS
    today = dt.date.today()
    CONGRESS = int(os.environ.get('CONGRESS', congress_for(today.year)))
    first_year = 2 * CONGRESS + 1787  # 119 -> 2025
    years = [y for y in (first_year, first_year + 1) if y <= today.year]
    OUT.mkdir(exist_ok=True)
    BILL_DIR.mkdir(exist_ok=True)

    state = load_json(STATE_FILE, {})
    if state.get('congress') != CONGRESS:
        state = {'congress': CONGRESS, 'house': {}, 'senate': {}, 'votes': {}, 'info': {}}
    if state.get('version', 1) < 2:  # v1 over-counted House rolls; rescan (votes de-dupe)
        state['house'] = {}
        state['version'] = 2
    state.setdefault('info', {})
    votes_by_bill = state['votes']  # key -> list of vote dicts
    info_by_bill = state['info']    # key -> bill info from Congress.gov
    touched = set()

    print(f'Congress {CONGRESS}; years {years}; API key {"set" if API_KEY else "MISSING"}')
    for y in years:
        session = y - first_year + 1
        hs = state['house'].get(str(y), 0)
        print(f'House {y}: after roll {hs}')
        found, last = house_votes(y, hs)
        state['house'][str(y)] = last
        for v in found:
            add_vote(votes_by_bill, v, touched)
        print(f'  {len(found)} bill votes (through roll {last})')

        ss = state['senate'].get(str(session), 0)
        print(f'Senate session {session}: after vote {ss}')
        try:
            found, last = senate_votes(CONGRESS, session, ss)
            state['senate'][str(session)] = last
            for v in found:
                add_vote(votes_by_bill, v, touched)
            print(f'  {len(found)} bill votes (through vote {last})')
        except Exception as e:
            print(f'  ! Senate fetch failed, will retry next run: {e}')

    # Bill details + CRS summaries
    now = dt.datetime.utcnow()
    budget = int(os.environ.get('MAX_BILL_FETCHES', 1400))
    if API_KEY:
        def need(k):
            inf = info_by_bill.get(k)
            if not inf or k in touched:
                return 0
            age = (now - dt.datetime.fromisoformat(inf['_fetched'])).days if inf.get('_fetched') else 99
            if not inf.get('crs'):
                return 1 if age >= 1 else None
            return 2 if age >= 7 else None
        order = sorted((p, k) for k in votes_by_bill for p in [need(k)] if p is not None)
        for _, k in order[:budget]:
            t, n = BILL_RE.match(k.upper()).groups()
            try:
                inf = fetch_bill(CONGRESS, t.lower(), int(n))
            except Exception as e:
                print(f'  ! bill {k}: {e}')
                continue
            if inf:
                inf['_fetched'] = now.isoformat(timespec='seconds')
                info_by_bill[k] = inf
        print(f'Bill details refreshed: {min(len(order), budget)} of {len(order)} queued')
    else:
        print('No CONGRESS_API_KEY: skipping bill details and CRS summaries.')

    index = []
    for k, vs in votes_by_bill.items():
        t, n = BILL_RE.match(k.upper()).groups()
        rec = build_record(k, (t.lower(), int(n)), vs, info_by_bill.get(k))
        (BILL_DIR / f'{k}.json').write_text(json.dumps(rec, separators=(',', ':')))
        index.append({f: rec[f] for f in INDEX_FIELDS})
    index.sort(key=lambda r: r['lastVote'], reverse=True)
    meta = {
        'congress': CONGRESS,
        'updated': now.isoformat(timespec='minutes') + 'Z',
        'count': len(index),
        'withSummary': sum(1 for r in index if r['hasSummary']),
        'bills': index,
    }
    (OUT / 'index.json').write_text(json.dumps(meta, separators=(',', ':')))
    state['updated'] = meta['updated']
    STATE_FILE.write_text(json.dumps(state, separators=(',', ':')))
    print(f"Wrote {len(index)} bills ({meta['withSummary']} with CRS summaries).")


def add_vote(store, v, touched):
    k = bill_key(*v['bill'])
    lst = store.setdefault(k, [])
    vv = {x: v[x] for x in v if x != 'bill'}
    if not any(o['chamber'] == vv['chamber'] and o['roll'] == vv['roll'] and o.get('session') == vv.get('session') for o in lst):
        lst.append(vv)
        touched.add(k)


CONGRESS = 119

if __name__ == '__main__':
    sys.exit(main())
