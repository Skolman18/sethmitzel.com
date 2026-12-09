"""Congress Tracker data updater.

Finds every bill or resolution that got a House or Senate floor vote in the current
Congress, then pulls the bill's details and its official Congressional Research
Service (CRS) summary from govinfo.gov's free bulk data. No API key needed.

Sources (all official, all free):
  House votes   https://clerk.house.gov/evs/{year}/roll{NNN}.xml
  Senate votes  https://www.senate.gov/legislative/LIS/roll_call_lists/vote_menu_{congress}_{session}.xml
                https://www.senate.gov/legislative/LIS/roll_call_votes/vote{c}{s}/vote_{c}_{s}_{NNNNN}.xml
  Bills + CRS   https://www.govinfo.gov/bulkdata/BILLSTATUS/...   (free, no key)
  Bill text     https://www.govinfo.gov/content/pkg/BILLS-.../xml/... (section headings fallback)

Writes:
  congress/index.json         list of every voted bill (what the main page loads)
  congress/bill/{id}.json     full detail for one bill (what the bill page loads)
  congress/state.json         where the last run left off

Runs in GitHub Actions (see .github/workflows/update-congress.yml). Stdlib only.
"""
import datetime as dt
import hashlib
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


GOVINFO = 'https://www.govinfo.gov'


def kids(el, tag):
    """Direct children only, so amendments and related bills don't leak in."""
    return el.findall(tag) if el is not None else []


def fetch_bill(congress, t, n):
    """Bill details + CRS summary from govinfo.gov's free BILLSTATUS bulk data (no key)."""
    raw = fetch(f'{GOVINFO}/bulkdata/BILLSTATUS/{congress}/{t}/BILLSTATUS-{congress}{t}{n}.xml',
                accept='application/xml')
    time.sleep(0.2)
    if not raw or b'<billStatus' not in raw[:500]:
        return None
    b = ET.fromstring(raw).find('bill')
    if b is None:
        return None
    official = ''
    titles = [(txt(i, 'titleType'), txt(i, 'title')) for i in kids(b.find('titles'), 'item')]
    for want in ('Official Title as Introduced', 'Official Title'):
        official = next((tt for ty, tt in titles if ty.startswith(want)), '')
        if official:
            break
    display = txt(b, 'title')
    sp = (kids(b.find('sponsors'), 'item') or [None])[0]
    la = b.find('latestAction')
    out = {
        'officialTitle': official or display,
        'displayTitle': display,
        'introduced': txt(b, 'introducedDate'),
        'policyArea': txt(b, 'policyArea/name'),
        'sponsor': {'name': txt(sp, 'fullName'), 'party': txt(sp, 'party'), 'state': txt(sp, 'state')} if sp is not None else None,
        'cosponsors': len(kids(b.find('cosponsors'), 'item')),
        'latestAction': {'actionDate': txt(la, 'actionDate'), 'text': txt(la, 'text')} if la is not None else {},
        'laws': [f"{txt(l, 'type') or 'Public Law'} {txt(l, 'number')}".strip() for l in kids(b.find('laws'), 'item')],
    }
    sums = kids(b.find('summaries'), 'summary')
    if sums:
        sm = sorted(sums, key=lambda x: (txt(x, 'actionDate'), txt(x, 'updateDate')))[-1]
        plain, bullets, heading = crs_to_plain(txt(sm, 'text'))
        if plain:
            out['crs'] = {
                'summary': plain, 'bullets': bullets, 'heading': heading,
                'version': txt(sm, 'actionDesc') or VERSION_NAME.get(txt(sm, 'versionCode'), ''),
                'versionDate': txt(sm, 'actionDate'),
            }
    if 'crs' not in out:
        out['fallback'] = {
            'summary': title_to_plain(out['officialTitle'], t),
            'bullets': section_headings(b, congress, t, n),
        }
    return out


# ---- free fallback while CRS hasn't written a summary yet
VERBS = {'providing': 'provides', 'expressing': 'expresses', 'electing': 'elects', 'authorizing': 'authorizes',
         'condemning': 'condemns', 'supporting': 'supports', 'recognizing': 'recognizes', 'designating': 'designates',
         'honoring': 'honors', 'calling': 'calls', 'establishing': 'establishes', 'amending': 'amends',
         'directing': 'directs', 'requesting': 'requests', 'disapproving': 'disapproves', 'raising': 'raises',
         'relating': 'relates', 'permitting': 'permits', 'waiving': 'waives', 'affirming': 'affirms',
         'reaffirming': 'reaffirms', 'commemorating': 'commemorates', 'congratulating': 'congratulates',
         'mourning': 'mourns', 'opposing': 'opposes', 'encouraging': 'encourages', 'urging': 'urges',
         'making': 'makes', 'appointing': 'appoints', 'adopting': 'adopts', 'censuring': 'censures',
         'impeaching': 'impeaches', 'removing': 'removes', 'requiring': 'requires', 'declaring': 'declares',
         'celebrating': 'celebrates', 'acknowledging': 'acknowledges', 'proposing': 'proposes',
         'setting': 'sets', 'correcting': 'corrects', 'directing the': 'directs the'}
NOUN = {'hr': 'bill', 's': 'bill', 'hjres': 'joint resolution', 'sjres': 'joint resolution',
        'hconres': 'concurrent resolution', 'sconres': 'concurrent resolution', 'hres': 'resolution', 'sres': 'resolution'}


def title_to_plain(title, t):
    """'To require DHS to ...' -> 'This bill would require DHS to ...' (the official title, unchanged in meaning)."""
    s = re.sub(r'\s+', ' ', title or '').strip()
    if not s:
        return ''
    s = re.sub(r'^(An Act|A Bill|A bill|A joint resolution|A concurrent resolution|A resolution)\s+', '', s)
    noun = NOUN.get(t, 'bill')
    s = re.sub(r',?\s*and for other purposes\.?$', '', s, flags=re.I)
    if not s.endswith('.'):
        s += '.'
    m = re.match(r'^[Tt]o\s+(.*)$', s)
    if m:
        return f'This {noun} would {m.group(1)}'
    first, _, rest = s.partition(' ')
    verb = VERBS.get(first.lower())
    if verb:
        return f'This {noun} {verb} {rest}'
    return f'Official title: {s}'


SKIP_HEAD = re.compile(r'^(short title|table of contents|definitions?|findings|sense of (the )?(congress|senate|house)|'
                       r'rule of construction|severability|effective date|purposes?)\b', re.I)


def section_headings(b, congress, t, n):
    """Free 'what's in it' list: the headings of the bill's titles or sections, from govinfo bill text."""
    url = None
    versions = sorted(kids(b.find('textVersions'), 'item'), key=lambda i: txt(i, 'date'))
    for v in reversed(versions):
        for f in kids(v.find('formats'), 'item'):
            u = txt(f, 'url')
            m = re.search(r'(BILLS-\d+[a-z]+\d+[a-z]+)\.xml$', u)
            if m:
                url = f'{GOVINFO}/content/pkg/{m.group(1)}/xml/{m.group(1)}.xml'
                break
        if url:
            break
    if not url:
        return []
    try:
        raw = fetch(url, accept='application/xml')
    except Exception as e:
        print(f'  ! text {t}{n}: {e}')
        return []
    time.sleep(0.2)
    if not raw or b'<' not in raw[:50]:
        return []
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        return []
    body = root.find('.//legis-body')
    if body is None:
        body = root.find('.//resolution-body')
    if body is None:
        return []

    def flat(el):
        return re.sub(r'\s+', ' ', ''.join(el.itertext())).strip() if el is not None else ''

    def line(el):
        enum, head = flat(el.find('enum')).rstrip('.'), flat(el.find('header'))
        if not head:
            return ''
        head = head[0].upper() + head[1:]
        tag = {'division': 'Division', 'title': 'Title', 'subtitle': 'Subtitle'}.get(el.tag, 'Sec.')
        return f'{tag} {enum}: {head}' if enum else head

    out = []
    tops = [e for e in body if e.tag in ('division', 'title')]
    if len(tops) >= 2:
        out = [line(e) for e in tops]
    else:
        secs = body.findall('section') or body.findall('.//section')
        out = [line(e) for e in secs if not SKIP_HEAD.match(flat(e.find('header')))]
    out = [x for x in out if x]
    if len(out) > 12:
        extra = len(out) - 12
        out = out[:12] + [f'…and {extra} more.']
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

# Plain-English one-liners. congress/plain.json holds hand-written ones keyed by bill id; House rules get a
# generated one, since they all do the same thing: set the terms of debate for other bills.
PLAIN = {}
BILL_REF = re.compile(r'\((H\.\s?R\.|S\.|H\.\s?J\.\s?Res\.|S\.\s?J\.\s?Res\.|H\.\s?Con\.\s?Res\.|S\.\s?Con\.\s?Res\.|H\.\s?Res\.|S\.\s?Res\.)\s?(\d+)\)', re.I)


def rule_plain(official):
    refs = []
    for m in BILL_REF.finditer(official or ''):
        lab = re.sub(r'\s+', '', m.group(1)) + ' ' + m.group(2)
        lab = lab.replace('J.Res.', 'J.Res.').replace('Con.Res.', 'Con.Res.')
        if lab not in refs:
            refs.append(lab)
    if not refs:
        return 'A House procedural vote that sets the rules for debating other bills: how long debate lasts and which changes can be offered.'
    names = refs[0] if len(refs) == 1 else ', '.join(refs[:-1]) + ' and ' + refs[-1]
    return f'A House procedural vote that sets the rules for debating {names}: how long debate lasts and which changes can be offered.'


def plain_hash(summary):
    """First 12 chars of the sha1 of the CRS summary text. A plain-language summary is only
    carried over when the CRS text it was written from is byte-identical to today's."""
    return hashlib.sha1((summary or '').encode()).hexdigest()[:12]


# Plain-language summaries (plainSummary / plainWho) are written by a separate free agent
# check, NOT by this script — there is no paid API call here. This script only carries them
# forward: when a bill's CRS summary text is unchanged, the existing plain fields are kept
# from the bill file already on disk. If the CRS text changed (or no plain fields exist),
# they are left blank for the agent check to fill.
def build_record(key, bill, votes, info):
    t, n = bill
    title = ''
    crs = (info or {}).get('crs') or {}
    fb = (info or {}).get('fallback') or {}
    if crs.get('heading') and not RULE_RE.match(crs['heading']):
        title = crs['heading']
    disp = (info or {}).get('displayTitle', '')
    if not title and disp and len(disp) <= 160 and not RULE_RE.match(disp):
        title = disp
    descs = [v['desc'] for v in sorted(votes, key=lambda v: v['date']) if v.get('desc')]
    if not title and descs:
        title = descs[-1]
    official = (info or {}).get('officialTitle', '')
    if not title:
        title = official or f'{TYPE_LABEL[t]} {n}'
    title = re.sub(r',?\s*and for other purposes\.?$', '', title.strip(), flags=re.I)
    is_rule = t == 'hres' and bool(RULE_RE.match(official or title))
    hv = headline_vote(votes)
    plain = rule_plain(official or title) if is_rule else PLAIN.get(key, '')
    return {
        'id': key,
        'congress': CONGRESS,
        'type': t,
        'number': n,
        'label': f'{TYPE_LABEL[t]} {n}',
        'kind': 'House Rule' if is_rule else TYPE_KIND[t],
        'title': title.strip(),
        'officialTitle': official,
        'plain': plain,
        'plainSummary': '',
        'plainWho': '',
        'plainSourceHash': '',
        'summary': crs.get('summary') or fb.get('summary', ''),
        'bullets': crs.get('bullets') or fb.get('bullets', []),
        'summarySource': 'crs' if crs.get('summary') else ('title' if fb.get('summary') else ''),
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

INDEX_FIELDS = ('id', 'label', 'type', 'number', 'kind', 'title', 'plain', 'plainSummary', 'plainWho', 'plainSourceHash', 'summary', 'hasSummary', 'summarySource', 'status',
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

    PLAIN.update(load_json(OUT / 'plain.json', {}))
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

    print(f'Congress {CONGRESS}; years {years}')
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
    def need(k):
        inf = info_by_bill.get(k)
        if not inf or inf.get('_src') != 'govinfo' or k in touched:
            return 0
        age = (now - dt.datetime.fromisoformat(inf['_fetched'])).days if inf.get('_fetched') else 99
        if not inf.get('crs'):
            return 1 if age >= 1 else None   # check daily until CRS publishes
        return 2 if age >= 7 else None       # then weekly, for status changes
    order = sorted((p, k) for k in votes_by_bill for p in [need(k)] if p is not None)
    done = 0
    for _, k in order[:budget]:
        t, n = BILL_RE.match(k.upper()).groups()
        try:
            inf = fetch_bill(CONGRESS, t.lower(), int(n))
        except Exception as e:
            print(f'  ! bill {k}: {e}')
            continue
        if inf:
            inf['_fetched'] = now.isoformat(timespec='seconds')
            inf['_src'] = 'govinfo'
            info_by_bill[k] = inf
            done += 1
    print(f'Bill details refreshed from govinfo.gov: {done} of {len(order)} queued')

    # Plain-language carry-over: keep an existing plainSummary/plainWho only when the CRS
    # summary text it was written from is unchanged (hash match). Otherwise leave blank.
    old_records = {}
    for pf in BILL_DIR.glob('*.json'):
        old_records[pf.stem] = load_json(pf, {})
    index = []
    for k, vs in votes_by_bill.items():
        t, n = BILL_RE.match(k.upper()).groups()
        rec = build_record(k, (t.lower(), int(n)), vs, info_by_bill.get(k))
        old = old_records.get(k) or {}
        if rec.get('hasSummary') and old.get('plainSummary') and old.get('plainSourceHash') == plain_hash(rec.get('summary', '')):
            rec['plainSummary'] = old['plainSummary']
            rec['plainWho'] = old.get('plainWho', '')
            rec['plainSourceHash'] = old['plainSourceHash']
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
