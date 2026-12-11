"""Every recorded House and Senate roll call, with how each member voted.

Raw roll calls are kept append-only, one per line, in congress[/archive/N]/raw/*.jsonl so they
never have to be fetched twice and a later run can never silently overwrite them.

  House   https://clerk.house.gov/evs/{year}/roll{NNN}.xml          (member id = bioguide)
  Senate  https://www.senate.gov/legislative/LIS/roll_call_lists/vote_menu_{c}_{s}.xml
          https://www.senate.gov/legislative/LIS/roll_call_votes/vote{c}{s}/vote_{c}_{s}_{NNNNN}.xml
                                                                     (member id = LIS id -> bioguide)
"""
import datetime as dt
import json
import re
import time
import xml.etree.ElementTree as ET

from congress_core import fetch, txt, parse_bill_id, order_parties, sum_parties, PARTY_NAME

CAST = {'yea': 'Y', 'aye': 'Y', 'guilty': 'Y', 'nay': 'N', 'no': 'N', 'not guilty': 'N',
        'present': 'P', 'not voting': 'V'}
PARTY_LETTER = {'Republican': 'R', 'Democrat': 'D', 'Democratic': 'D', 'Independent': 'I'}


def cast_code(text):
    c = (text or '').strip().lower()
    if c in CAST:
        return CAST[c]
    if c.startswith('present'):
        return 'P'
    return 'O'  # e.g. a name, in the election of the Speaker


def _house_when(meta):
    date_s, time_s = txt(meta, 'action-date'), txt(meta, 'action-time')
    for f, s in (('%d-%b-%Y %I:%M %p', f'{date_s} {time_s}'), ('%d-%b-%Y', date_s)):
        try:
            return dt.datetime.strptime(s, f)
        except ValueError:
            pass
    return None


def parse_house_full(raw, year):
    """Returns (roll, casts, roster) for one Clerk roll-call XML file."""
    root = ET.fromstring(raw)
    meta = root.find('vote-metadata')
    roll = int(txt(meta, 'rollcall-num'))
    when = _house_when(meta)
    legis = txt(meta, 'legis-num')
    bill = parse_bill_id(legis)
    parties = []
    for p in meta.findall('vote-totals/totals-by-party'):
        name = txt(p, 'party')
        parties.append({
            'party': 'Democrat' if name.startswith('Democrat') else name,
            'yea': int(txt(p, 'yea-total') or txt(p, 'aye-total') or 0),
            'nay': int(txt(p, 'nay-total') or txt(p, 'no-total') or 0),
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
    casts, roster = {}, {}
    for rv in root.iter('recorded-vote'):
        leg = rv.find('legislator')
        if leg is None or not leg.get('name-id'):
            continue
        mid = leg.get('name-id')
        casts[mid] = cast_code(txt(rv, 'vote'))
        roster[mid] = {'name': leg.get('unaccented-name') or (leg.text or '').strip(),
                       'party': leg.get('party', ''), 'state': leg.get('state', ''), 'chamber': 'House'}
    rec = {
        'id': f'h{year}-{roll}', 'chamber': 'House', 'congress': int(txt(meta, 'congress') or 0),
        'session': 1 if txt(meta, 'session').startswith('1') else 2, 'roll': roll, 'year': year,
        'date': when.isoformat(timespec='minutes') if when else '',
        'question': txt(meta, 'vote-question'), 'result': txt(meta, 'vote-result'),
        'voteType': txt(meta, 'vote-type').title(), 'desc': txt(meta, 'vote-desc'),
        'issue': legis, 'bill': list(bill) if bill else None,
        'amendment': txt(meta, 'amendment-num'),
        'parties': order_parties(parties), 'total': total,
        'source': f'https://clerk.house.gov/Votes/{year}{roll:03d}',
        'xml': f'https://clerk.house.gov/evs/{year}/roll{roll:03d}.xml',
    }
    return rec, casts, roster


def parse_senate_full(raw, congress, session, num, lis_map):
    root = ET.fromstring(raw)
    doc = root.find('document')
    dtype, dnum = txt(doc, 'document_type'), txt(doc, 'document_number')
    bill = parse_bill_id(f'{dtype}{dnum}') if doc is not None else None
    date_s = re.sub(r'\s+', ' ', txt(root, 'vote_date'))
    when = None
    for fmt in ('%B %d, %Y, %I:%M %p', '%B %d, %Y'):
        try:
            when = dt.datetime.strptime(date_s, fmt)
            break
        except ValueError:
            pass
    tally, casts, roster = {}, {}, {}
    for m in root.findall('members/member'):
        pl = txt(m, 'party')
        party = PARTY_NAME.get(pl, pl or 'Other')
        code = cast_code(txt(m, 'vote_cast'))
        t = tally.setdefault(party, {'party': party, 'yea': 0, 'nay': 0, 'present': 0, 'notVoting': 0})
        t[{'Y': 'yea', 'N': 'nay', 'P': 'present'}.get(code, 'notVoting')] += 1
        lis = txt(m, 'lis_member_id')
        if not lis:
            continue
        key = lis_map.get(lis, f'lis:{lis}')
        casts[key] = code
        roster[key] = {'name': f"{txt(m, 'first_name')} {txt(m, 'last_name')}".strip(), 'party': pl,
                       'state': txt(m, 'state'), 'chamber': 'Senate', 'lis': lis}
    parties = order_parties(list(tally.values()))
    question = txt(root, 'vote_question_text') or txt(root, 'question')
    question = re.sub(r'\s*\([^()]*\d+\s*\)\s*$', '', question)
    issue = f'{dtype} {dnum}'.strip() if doc is not None else ''
    rec = {
        'id': f's{congress}-{session}-{num}', 'chamber': 'Senate', 'congress': congress, 'session': session,
        'roll': num, 'year': when.year if when else 2 * congress + 1786 + session,
        'date': when.isoformat(timespec='minutes') if when else '',
        'question': question, 'result': txt(root, 'vote_result'), 'voteType': '',
        'desc': txt(doc, 'document_short_title') or txt(doc, 'document_title') or txt(root, 'vote_title'),
        'issue': issue, 'bill': list(bill) if bill else None,
        'amendment': txt(root, 'amendment/amendment_number'),
        'parties': parties,
        'total': sum_parties(parties) if parties else {
            'yea': int(txt(root, 'count/yeas') or 0), 'nay': int(txt(root, 'count/nays') or 0),
            'present': int(txt(root, 'count/present') or 0), 'notVoting': int(txt(root, 'count/absent') or 0)},
        'source': (f'https://www.senate.gov/legislative/LIS/roll_call_votes/vote{congress}{session}/'
                   f'vote_{congress}_{session}_{num:05d}.htm'),
        'xml': (f'https://www.senate.gov/legislative/LIS/roll_call_votes/vote{congress}{session}/'
                f'vote_{congress}_{session}_{num:05d}.xml'),
    }
    return rec, casts, roster


# ---------------------------------------------------------------- raw store
class RawStore:
    """Append-only JSONL of roll calls. A roll id is written once and never rewritten."""

    def __init__(self, folder):
        self.folder = folder
        folder.mkdir(parents=True, exist_ok=True)
        self.rolls, self.casts, self.files = {}, {}, {}
        for f in sorted(folder.glob('*.jsonl')):
            for line in f.read_text().splitlines():
                if not line.strip():
                    continue
                try:
                    r = json.loads(line)
                except json.JSONDecodeError:
                    continue
                c = r.pop('casts', {})
                self.rolls[r['id']] = r
                self.casts[r['id']] = c
        self.roster = {}
        rp = folder / 'roster.json'
        if rp.exists():
            try:
                self.roster = json.loads(rp.read_text())
            except Exception:
                self.roster = {}
        self.new = 0

    def has(self, rid):
        return rid in self.rolls

    def add(self, rec, casts, roster, fname):
        if rec['id'] in self.rolls:
            return False
        line = json.dumps({**rec, 'casts': casts}, separators=(',', ':'))
        with open(self.folder / fname, 'a') as fh:
            fh.write(line + '\n')
        self.rolls[rec['id']] = rec
        self.casts[rec['id']] = casts
        for k, v in roster.items():
            self.roster[k] = {**self.roster.get(k, {}), **v}
        self.new += 1
        return True

    def save_roster(self):
        (self.folder / 'roster.json').write_text(json.dumps(self.roster, separators=(',', ':'), sort_keys=True))


def sync_house(store, year, start_after, log, max_misses=3):
    """Fetch Clerk rolls after `start_after` for one year. Returns the last roll seen."""
    n, misses, last = start_after + 1, 0, start_after
    while misses < max_misses:
        if store.has(f'h{year}-{n}'):
            last, misses, n = n, 0, n + 1
            continue
        try:
            raw = fetch(f'https://clerk.house.gov/evs/{year}/roll{n:03d}.xml')
        except Exception as e:
            log.error('house', f'{year} roll {n}: {e} (will retry next run)')
            break
        if raw is None or b'<rollcall-vote' not in raw[:2000]:
            misses += 1
        else:
            misses, last = 0, n
            try:
                rec, casts, roster = parse_house_full(raw, year)
                store.add(rec, casts, roster, f'house-{year}.jsonl')
            except Exception as e:
                log.error('house', f'{year} roll {n}: could not read ({e})')
        n += 1
        time.sleep(0.12)
    return last


def sync_senate(store, congress, session, start_after, lis_map, log, fails):
    """Fetch Senate votes after `start_after`, plus any that failed on earlier runs.
    A vote that won't load never blocks the ones after it: it's remembered in `fails` and retried
    on each run (up to 10 runs, then logged as missing in the quality report)."""
    url = f'https://www.senate.gov/legislative/LIS/roll_call_lists/vote_menu_{congress}_{session}.xml'
    menu_raw = fetch(url)
    if menu_raw is None or b'<vote_summary' not in menu_raw[:3000]:
        return start_after
    root = ET.fromstring(menu_raw)
    nums = sorted(int(txt(v, 'vote_number')) for v in root.iter('vote') if txt(v, 'vote_number').isdigit())
    prefix = f's{congress}-{session}-'
    retry = sorted(int(k[len(prefix):]) for k in fails if k.startswith(prefix))
    todo = sorted(set(retry) | {n for n in nums if n > start_after})
    last = max([start_after] + [n for n in nums if n > start_after])
    blocked = 0
    for num in todo:
        rid = f'{prefix}{num}'
        if store.has(rid):
            fails.pop(rid, None)
            continue
        xurl = (f'https://www.senate.gov/legislative/LIS/roll_call_votes/vote{congress}{session}/'
                f'vote_{congress}_{session}_{num:05d}.xml')
        try:
            raw = fetch(xurl)
            if not raw or b'<roll_call_vote' not in raw[:3000]:
                raise RuntimeError('not available yet')
            rec, casts, roster = parse_senate_full(raw, congress, session, num, lis_map)
            store.add(rec, casts, roster, f'senate-{congress}-{session}.jsonl')
            fails.pop(rid, None)
            blocked = 0
        except Exception as e:
            fails[rid] = fails.get(rid, 0) + 1
            blocked += 1
            log.warn('senate', f'vote {session}-{num}: {e} (retry {fails[rid]})')
            if fails[rid] >= 10:
                log.error('senate', f'vote {session}-{num} still unavailable after 10 runs')
            if blocked >= 25:  # the site is refusing everything right now; stop and try tomorrow
                log.error('senate', 'senate.gov refused 25 votes in a row; stopping until the next run')
                for n2 in todo[todo.index(num) + 1:]:
                    if not store.has(f'{prefix}{n2}'):
                        fails.setdefault(f'{prefix}{n2}', 0)
                break
            time.sleep(3)
        time.sleep(0.25)
    return last


# ---------------------------------------------------------------- per-vote analysis
def party_positions(casts, party_of):
    """Majority position (Y/N) of each major party, and who crossed it."""
    counts = {}
    for k, c in casts.items():
        p = party_of(k)
        if p in ('R', 'D') and c in 'YN':
            counts.setdefault(p, {'Y': 0, 'N': 0})[c] += 1
    pos = {p: ('Y' if v['Y'] > v['N'] else 'N' if v['N'] > v['Y'] else None) for p, v in counts.items()}
    cross = {p: (v['N'] if pos[p] == 'Y' else v['Y'] if pos[p] == 'N' else 0) for p, v in counts.items()}
    return pos, cross, counts
