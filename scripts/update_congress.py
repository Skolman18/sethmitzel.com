"""Congress Tracker data updater (runs daily in GitHub Actions; stdlib only, no API keys).

For the current Congress it writes to congress/ (same paths as before, so anything that edits
congress/bill/*.json keeps working). Past Congresses go to congress/archive/{n}/.

Per Congress:
  index.json          every bill/resolution with a recorded floor vote (list pages)
  bill/{id}.json      full bill record: CRS summary, timeline, committees, CBO links, documents, votes
  votes.json          every recorded roll call (House + Senate)
  vote/{id}.json      one roll call, with each member's vote (aligned to members.json order)
  members.json        everyone who cast a vote, with attendance and voting stats
  member/{id}.json    one member: profile, committees, sponsored bills, full vote record
  meta.json           last successful sync, per-source status, data-quality report
  raw/*.jsonl         append-only original roll-call data (never rewritten)
  cache/{id}.json     the parsed official bill record (refreshed when stale)
Global (current Congress only):
  congresses.json, floor.json, introduced.json, zip/{prefix}.json

Helpers: congress_core.py (parsing, CRS text, status), congress_rolls.py, congress_bills.py,
congress_people.py. Tests: scripts/tests/test_congress.py
"""
import datetime as dt
import json
import os
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import congress_core as cc  # noqa: E402
import congress_rolls as cr  # noqa: E402
import congress_bills as cb  # noqa: E402
import congress_people as cp  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
CONG = ROOT / 'congress'
DETAIL_VERSION = 4  # bump to re-fetch every bill record after a parsing change


class Log:
    def __init__(self):
        self.errors = {}

    def error(self, src, msg):
        print(f'  ! [{src}] {msg}')
        self.errors.setdefault(src, []).append(msg)

    def warn(self, src, msg):
        # retryable problems with single items; they don't make the whole update a failure
        print(f'  ~ [{src}] {msg}')
        self.warnings = getattr(self, 'warnings', {})
        self.warnings.setdefault(src, []).append(msg)

    def failed(self, *srcs):
        return any(self.errors.get(s) for s in srcs)


def load(p, default):
    try:
        return json.loads(p.read_text())
    except Exception:
        return default


def write(p, obj, pretty=False):
    """Write JSON only when it changed (keeps git history small)."""
    s = json.dumps(obj, indent=1 if pretty else None, separators=None if pretty else (',', ':'), ensure_ascii=False)
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists() and p.read_text() == s:
        return False
    p.write_text(s)
    return True


def base_dir(n, current):
    return CONG if n == current else CONG / 'archive' / str(n)


def safe_id(key):
    return re.sub(r'[^A-Za-z0-9-]', '-', key)


def vote_kind(r):
    q = (r.get('question') or '').lower()
    if r.get('bill'):
        return 'Amendment' if (r.get('amendment') or re.search(r'\bamendment\b', q)) and 'concur' not in q and 'passage' not in q else 'Legislation'
    if (r.get('issue') or '').upper().startswith('PN') or 'nomination' in q or 'confirmation' in (r.get('desc') or '').lower():
        return 'Nomination'
    if 'quorum' in q:
        return 'Quorum call'
    if 'speaker' in q:
        return 'Election of the Speaker'
    if any(w in q for w in ('journal', 'adjourn', 'table', 'motion')):
        return 'Procedural'
    return 'Other'


def vote_view(r, cross):
    v = {k: r.get(k) for k in ('id', 'chamber', 'session', 'roll', 'date', 'question', 'result', 'voteType', 'desc',
                               'parties', 'total', 'source')}
    v['cross'] = cross
    return v


# ---------------------------------------------------------------- one Congress
def run_congress(n, current, log, now, legis, lis_map, current_ids, committees, plain):
    today = now.date()
    is_current = n == current
    base = base_dir(n, current)
    for d in ('bill', 'vote', 'member', 'cache', 'raw'):
        (base / d).mkdir(parents=True, exist_ok=True)
    first_year = 2 * n + 1787
    years = [y for y in (first_year, first_year + 1) if y <= today.year]

    state = load(base / 'state.json', {})
    if state.get('congress') != n:
        state = {'congress': n}
    state.setdefault('info', {})
    state.setdefault('raw', {'house': {}, 'senate': {}})
    fails = state.setdefault('fails', {})
    info = state['info']

    store = cr.RawStore(base / 'raw')
    # LIS -> bioguide, also from earlier runs, so a member's key never changes
    lmap = dict(lis_map)
    for k, v in store.roster.items():
        if v.get('lis') and not k.startswith('lis:'):
            lmap.setdefault(v['lis'], k)

    print(f'== {n}th Congress ({"current" if is_current else "archive"}) years {years}')
    for y in years:
        session = y - first_year + 1
        h0 = state['raw']['house'].get(str(y), 0)
        state['raw']['house'][str(y)] = cr.sync_house(store, y, h0, log)
        s0 = state['raw']['senate'].get(str(session), 0)
        try:
            state['raw']['senate'][str(session)] = cr.sync_senate(store, n, session, s0, lmap, log, fails)
        except Exception as e:
            log.error('senate', f'session {session}: {e}')
    store.save_roster()
    print(f'  roll calls stored: {len(store.rolls)} ({store.new} new)')

    rolls = sorted(store.rolls.values(), key=lambda r: (r.get('date') or '', r['id']))
    roster = store.roster

    def party_of(key):
        return (roster.get(key) or {}).get('party', '')[:1]

    positions, cross_by_roll = {}, {}
    for r in rolls:
        pos, cross, _ = cr.party_positions(store.casts.get(r['id'], {}), party_of)
        positions[r['id']], cross_by_roll[r['id']] = pos, cross

    # ---- bills that got a recorded vote
    votes_by_bill, new_bill_keys = {}, set()
    seen = set(state.get('seenRolls', []))
    new_ids = {r['id'] for r in rolls if r['id'] not in seen}
    for r in rolls:
        if r.get('bill'):
            k = f"{r['bill'][0]}{r['bill'][1]}"
            votes_by_bill.setdefault(k, []).append(vote_view(r, cross_by_roll[r['id']]))
            if r['id'] in new_ids:
                new_bill_keys.add(k)
    state['seenRolls'] = sorted(store.rolls)

    # ---- official bill records from govinfo (free, no key)
    budget = int(os.environ.get('MAX_BILL_FETCHES', 1500))
    nowiso = now.isoformat(timespec='seconds')

    def need(k):
        inf = info.get(k)
        cache_ok = (base / 'cache' / f'{k}.json').exists()
        if not inf or inf.get('_v') != DETAIL_VERSION or not cache_ok or k in new_bill_keys:
            return 0
        age = (now - dt.datetime.fromisoformat(inf['_fetched'])).days if inf.get('_fetched') else 99
        if not is_current:
            return None if age < 60 else 3
        if not inf.get('crs'):
            return 1 if age >= 1 else None
        # A bill sitting with the President can be signed or vetoed any day; the weekly
        # cadence left H.R. 185 showing "Sent to President" after its Dec 16, 2026 veto.
        la = ((inf.get('latestAction') or {}).get('text') or '').lower()
        if 'presented to president' in la:
            return 1 if age >= 1 else None
        return 2 if age >= 7 else None
    order = sorted((p, k) for k in votes_by_bill for p in [need(k)] if p is not None)
    done = failed = 0
    for _, k in order[:budget]:
        t, num = cc.BILL_RE.match(k.upper()).groups()
        try:
            full = cb.fetch_bill_full(n, t.lower(), int(num), nowiso)
        except Exception as e:
            failed += 1
            log.error('govinfo', f'{k}: {e}')
            continue
        if not full:
            failed += 1
            continue
        detail = full.pop('detail')
        full['_fetched'], full['_src'], full['_v'] = nowiso, 'govinfo', DETAIL_VERSION
        info[k] = full
        write(base / 'cache' / f'{k}.json', detail)
        done += 1
    print(f'  bill records refreshed from govinfo: {done} of {len(order)} queued ({failed} failed)')

    # ---- build bill records
    cc.CONGRESS = n
    cc.PLAIN.clear()
    cc.PLAIN.update(plain if is_current else {})
    old_records = {p.stem: load(p, {}) for p in (base / 'bill').glob('*.json')}
    bill_meta, index, quality = {}, [], {
        'missingSummary': [], 'staleSummary': [], 'noOfficialRecord': [], 'statusNotes': [], 'needsPlain': []}
    for k, vs in votes_by_bill.items():
        t, num = cc.BILL_RE.match(k.upper()).groups()
        t, num = t.lower(), int(num)
        inf = info.get(k)
        det = load(base / 'cache' / f'{k}.json', {}) if inf else {}
        rec = cc.build_record(k, (t, num), vs, inf)
        steps = cb.official_steps(det)
        roll_status = rec['status']
        rec['status'] = cb.official_status(t, roll_status, steps, rec['laws'])
        rec['congressUrl'] = cb.congress_gov_url(n, t, num)
        rec['steps'] = steps
        crs = (inf or {}).get('crs')
        rec['summaryStale'] = cb.summary_staleness(crs, det.get('textVersions', []), det.get('actions', []))
        rec['detail'] = det or None
        rec['originChamber'] = det.get('originChamber') or ('House' if t.startswith('h') else 'Senate')
        rec['cosponsorParty'] = det.get('cosponsorParty', {})
        rec['subjects'] = det.get('subjects', [])
        rec['committeeNames'] = [c['name'] for c in det.get('committees', [])]
        rec['hasCbo'] = bool(det.get('cbo'))
        rec['updateDate'] = det.get('updateDate', '')
        # bipartisan picture of the deciding vote in each chamber
        biparts = []
        for ch in ('House', 'Senate'):
            finals = [v for v in vs if v['chamber'] == ch and cc.is_final_vote(v['question'])]
            if finals:
                v = sorted(finals, key=lambda v: v['date'])[-1]
                pp = {p['party']: p for p in v['parties']}
                biparts.append({'chamber': ch, 'id': v['id'], 'date': v['date'], 'question': v['question'],
                                'result': v['result'],
                                'R': {'yea': pp.get('Republican', {}).get('yea', 0), 'nay': pp.get('Republican', {}).get('nay', 0)},
                                'D': {'yea': pp.get('Democrat', {}).get('yea', 0), 'nay': pp.get('Democrat', {}).get('nay', 0)},
                                'I': {'yea': pp.get('Independent', {}).get('yea', 0), 'nay': pp.get('Independent', {}).get('nay', 0)},
                                'cross': v.get('cross') or {}})
        rec['bipartisan'] = biparts
        # sources behind every section of the page
        src = []
        if det.get('source'):
            src.append({**det['source'], 'title': f"Bill status record for {rec['label']}",
                        'kind': 'official', 'covers': 'Titles, sponsor, cosponsors, actions, committees, CBO links, text versions, CRS summary'})
        src.append({'org': 'Congress.gov (Library of Congress)', 'title': f"{rec['label']} on Congress.gov",
                    'url': rec['congressUrl'], 'kind': 'official', 'covers': 'The full official bill page'})
        for v in sorted(vs, key=lambda v: v['date']):
            if v.get('source'):
                src.append({'org': 'Clerk of the U.S. House' if v['chamber'] == 'House' else 'U.S. Senate',
                            'title': f"{v['chamber']} roll call {v['roll']} ({v['question']})", 'url': v['source'],
                            'published': (v['date'] or '')[:10], 'kind': 'official', 'covers': 'Vote counts'})
        for c in det.get('cbo', []):
            src.append({'org': 'Congressional Budget Office', 'title': c['title'], 'url': c['url'],
                        'published': c['date'], 'kind': 'estimate', 'covers': 'Cost estimate'})
        rec['sources'] = src
        # plain-language carry-over (unchanged rule: keep only while the CRS text is identical)
        old = old_records.get(k) or {}
        if rec.get('hasSummary') and old.get('plainSummary') and old.get('plainSourceHash') == cc.plain_hash(rec.get('summary', '')):
            rec['plainSummary'] = old['plainSummary']
            rec['plainWho'] = old.get('plainWho', '')
            rec['plainSourceHash'] = old['plainSourceHash']
        # Status anti-regression: govinfo can lag a signing/veto by days. If the record
        # already on disk carries a later latest action than today's official fetch,
        # keep its status/latest action/steps instead of downgrading (e.g. Vetoed back
        # to Sent to President) until the official record catches up.
        _rank = ['Pending', 'Failed', 'Passed Senate', 'Passed House', 'Passed Congress',
                 'Adopted', 'Sent to President', 'Vetoed', 'Became Law']
        _old_la = (old.get('latestAction') or {}).get('actionDate', '')
        _new_la = (rec.get('latestAction') or {}).get('actionDate', '')
        if (_old_la > _new_la and old.get('status') in _rank and rec.get('status') in _rank
                and _rank.index(old['status']) > _rank.index(rec['status'])):
            rec['status'] = old['status']
            rec['latestAction'] = old['latestAction']
            rec['steps'] = {**steps, **(old.get('steps') or {})}
            steps = rec['steps']
        write(base / 'bill' / f'{k}.json', rec)
        idx = {f: rec.get(f) for f in cc.INDEX_FIELDS}
        idx.update({'originChamber': rec['originChamber'], 'introduced': rec['introduced'],
                    'cosponsors': rec['cosponsors'], 'cosponsorParty': rec['cosponsorParty'],
                    'subjects': rec['subjects'][:40], 'cbo': [{k: c[k] for k in ('title', 'date', 'url')} for c in det.get('cbo', [])[:4]], 'committees': rec['committeeNames'][:4],
                    'hasCbo': rec['hasCbo'], 'steps': steps, 'updateDate': rec['updateDate'],
                    'laws': rec['laws'], 'stale': bool(rec['summaryStale'])})
        index.append(idx)
        bill_meta[k] = {'label': rec['label'], 'title': cc_short(rec), 'status': rec['status']}
        # quality
        if not rec['hasSummary']:
            quality['missingSummary'].append(k)
        if rec['summaryStale']:
            quality['staleSummary'].append(k)
        if not inf:
            quality['noOfficialRecord'].append(k)
        if rec['hasSummary'] and not rec.get('plainSummary') and rec['kind'] != 'House Rule':
            quality['needsPlain'].append(k)
        if det and rec['laws'] and not steps.get('enacted'):
            quality['statusNotes'].append({'id': k, 'note': 'Has a law number but no signing action in the record yet'})
        if det and roll_status in ('Passed House', 'Passed Congress') and not steps.get('passedHouse') and det.get('actions'):
            quality['statusNotes'].append({'id': k, 'note': 'A House roll call shows passage; the official action list does not yet'})
    index.sort(key=lambda r: r['lastVote'] or '', reverse=True)

    # ---- members
    start, end = f'{first_year}-01-03', f'{first_year + 2}-01-03'
    stats = {}
    for r in rolls:
        pos = positions[r['id']]
        for key, code in store.casts.get(r['id'], {}).items():
            s = stats.setdefault(key, {'votes': 0, 'Y': 0, 'N': 0, 'P': 0, 'V': 0, 'O': 0, 'withParty': 0, 'partyVotes': 0,
                                       'first': r['date'], 'last': r['date'], 'chambers': set()})
            s['votes'] += 1
            s[code if code in 'YNPVO' else 'O'] += 1
            s['last'] = r['date']
            s['chambers'].add(r['chamber'])
            p = party_of(key)
            if code in 'YN' and pos.get(p):
                s['partyVotes'] += 1
                s['withParty'] += code == pos[p]
    sponsored = {}
    for k, inf in info.items():
        sp = (inf or {}).get('sponsor') or {}
        if sp.get('id') and k in votes_by_bill:
            sponsored.setdefault(sp['id'], []).append(k)
    members = []
    for key, s in stats.items():
        person = legis.get(key)
        rr = roster.get(key, {})
        chamber = rr.get('chamber') or sorted(s['chambers'])[0]
        term = cp.term_for(person, start, end, chamber) if person else None
        party_full = (term or {}).get('party') or {'R': 'Republican', 'D': 'Democrat', 'I': 'Independent'}.get(rr.get('party', '')[:1], rr.get('party', ''))
        name = cp.display_name(person, rr.get('name', key))
        m = {
            'id': key, 'slug': safe_id(key), 'name': name,
            'last': ((person or {}).get('name') or {}).get('last') or rr.get('name', key).split()[-1],
            'party': cp.PARTY_SHORT.get(party_full, party_full[:1]), 'partyName': party_full,
            'state': (term or {}).get('state') or rr.get('state', ''),
            'district': (term or {}).get('district') if chamber == 'House' else None,
            'chamber': chamber, 'chambers': sorted(s['chambers']),
            'since': cp.first_served(person, chamber) if person else '',
            'current': key in current_ids and is_current,
            'votes': s['votes'], 'yea': s['Y'], 'nay': s['N'], 'present': s['P'], 'missed': s['V'], 'other': s['O'],
            'withParty': round(100 * s['withParty'] / s['partyVotes'], 1) if s['partyVotes'] else None,
            'firstVote': s['first'], 'lastVote': s['last'],
            'sponsoredVoted': len(sponsored.get(key, [])),
        }
        members.append(m)
    members.sort(key=lambda m: (m['chamber'], m['state'], m['district'] if m['district'] is not None else -1, m['last']))
    order = {m['id']: i for i, m in enumerate(members)}

    # ---- votes list + per-vote files
    vlist = []
    for r in rolls:
        casts = store.casts.get(r['id'], {})
        bk = f"{r['bill'][0]}{r['bill'][1]}" if r.get('bill') else ''
        bm = bill_meta.get(bk, {})
        summary = {
            'id': r['id'], 'chamber': r['chamber'], 'date': r['date'], 'roll': r['roll'], 'session': r['session'],
            'question': r['question'], 'result': r['result'], 'desc': r.get('desc', ''), 'issue': r.get('issue', ''),
            'kind': vote_kind(r), 'bill': bk, 'billLabel': bm.get('label', ''), 'billTitle': bm.get('title', ''),
            'total': r['total'],
            'R': next(([p['yea'], p['nay']] for p in r['parties'] if p['party'] == 'Republican'), None),
            'D': next(([p['yea'], p['nay']] for p in r['parties'] if p['party'] == 'Democrat'), None),
            'cross': cross_by_roll[r['id']],
        }
        vlist.append(summary)
        cs = ['-'] * len(members)
        for key, code in casts.items():
            if key in order:
                cs[order[key]] = code
        write(base / 'vote' / f"{r['id']}.json", {
            **summary, 'voteType': r.get('voteType', ''), 'amendment': r.get('amendment', ''),
            'parties': r['parties'], 'positions': positions[r['id']], 'source': r.get('source', ''),
            'xml': r.get('xml', ''), 'casts': ''.join(cs), 'members': len(members)})
    vidx = {v['id']: i for i, v in enumerate(vlist)}

    for m in members:
        cs = ['-'] * len(vlist)
        for rid, casts in store.casts.items():
            if m['id'] in casts and rid in vidx:
                cs[vidx[rid]] = casts[m['id']]
        person = legis.get(m['id'])
        term = cp.term_for(person, start, end, m['chamber']) if person else None
        contact = {}
        if is_current and m['current'] and term:
            contact = {k: term.get(k) for k in ('url', 'phone', 'address', 'contact_form', 'office') if term.get(k)}
        ids = (person or {}).get('id', {})
        write(base / 'member' / f"{m['slug']}.json", {
            **m, 'contact': contact,
            'committees': committees.get(m['id'], []) if is_current else [],
            'sponsored': [{'id': k, **bill_meta.get(k, {})} for k in sponsored.get(m['id'], [])],
            'links': {'bioguide': f"https://bioguide.congress.gov/search/bio/{m['id']}" if ids.get('bioguide') else '',
                      'congress': f"https://www.congress.gov/member/{m['id']}" if ids.get('bioguide') else ''},
            'casts': ''.join(cs)})

    # ---- top-level files
    write(base / 'votes.json', {'congress': n, 'count': len(vlist), 'votes': vlist})
    write(base / 'members.json', {'congress': n, 'count': len(members), 'members': members})
    meta_old = load(base / 'meta.json', {})
    ok = not log.failed('house', 'senate', 'govinfo')
    counts = {
        'bills': len(index), 'withCrs': sum(1 for b in index if b['hasSummary']),
        'withPlain': sum(1 for b in index if b.get('plainSummary') or b.get('plain')),
        'rollCalls': len(rolls), 'houseRolls': sum(1 for r in rolls if r['chamber'] == 'House'),
        'senateRolls': sum(1 for r in rolls if r['chamber'] == 'Senate'), 'members': len(members),
        'becameLaw': sum(1 for b in index if b['status'] == 'Became Law'),
    }
    # gaps in House roll numbering (a roll we never managed to load)
    gaps = []
    for y in years:
        have = sorted(r['roll'] for r in rolls if r['chamber'] == 'House' and r.get('year') == y)
        if have:
            gaps += [f'House {y} roll {i}' for i in range(1, have[-1] + 1) if i not in set(have)]
    meta = {
        'congress': n, 'current': is_current, 'years': [first_year, first_year + 1],
        'lastAttempt': now.isoformat(timespec='minutes') + 'Z',
        'lastSuccess': (now.isoformat(timespec='minutes') + 'Z') if ok else meta_old.get('lastSuccess'),
        'ok': ok, 'errors': {k: v[:25] for k, v in log.errors.items()},
        'warnings': {k: v[:25] for k, v in getattr(log, 'warnings', {}).items()}, 'counts': counts,
        'quality': {**{k: v for k, v in quality.items()}, 'missingRolls': gaps[:200], 'senateRetrying': sorted(fails)},
    }
    write(base / 'meta.json', meta, pretty=True)
    write(base / 'index.json', {'congress': n, 'updated': meta['lastAttempt'], 'lastSuccess': meta['lastSuccess'],
                                'count': len(index), 'withSummary': counts['withCrs'], 'bills': index})
    if not is_current and ok and today > dt.date(first_year + 2, 3, 1):
        state['complete'] = True
    write(base / 'state.json', state)
    print(f"  wrote {len(index)} bills, {len(vlist)} roll calls, {len(members)} members")
    return meta


def cc_short(rec):
    return rec.get('title', '')


def write_congresses(current):
    congresses = []
    dirs = [CONG] + (sorted((CONG / 'archive').glob('*'), reverse=True) if (CONG / 'archive').exists() else [])
    for d in dirs:
        m = load(d / 'meta.json', {})
        if m.get('congress'):
            congresses.append({'congress': m['congress'], 'current': m['congress'] == current,
                               'years': m.get('years'), 'path': str(d.relative_to(ROOT)).replace('\\', '/') + '/',
                               'bills': m.get('counts', {}).get('bills'), 'rollCalls': m.get('counts', {}).get('rollCalls'),
                               'lastSuccess': m.get('lastSuccess')})
    write(CONG / 'congresses.json', {'current': current, 'congresses': congresses})


# ---------------------------------------------------------------- main
def main():
    now = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).replace(microsecond=0)
    current = int(os.environ.get('CONGRESS', cc.congress_for(now.year)))
    log = Log()
    CONG.mkdir(exist_ok=True)
    try:
        legis, lis_map, current_ids = cp.load_legislators(True)
        print(f'legislators: {len(legis)} ({len(current_ids)} current)')
    except Exception as e:
        log.error('members', f'legislator data unavailable: {e}')
        legis, lis_map, current_ids = {}, {}, set()
    try:
        committees = cp.load_committees()
    except Exception as e:
        log.error('members', f'committee data unavailable: {e}')
        committees = {}
    plain = load(CONG / 'plain.json', {})

    if os.environ.get('ONLY_ARCHIVE'):
        # Past Congresses: build each once, refreshing until complete. Runs as its own workflow step.
        for a in [x for x in os.environ.get('ARCHIVE_CONGRESSES', '').split(',') if x.strip().isdigit()]:
            n = int(a)
            if n >= current or load(base_dir(n, current) / 'state.json', {}).get('complete'):
                print(f'{n}th Congress archive already complete')
                continue
            run_congress(n, current, Log(), now, legis, lis_map, set(), {}, {})
        write_congresses(current)
        return

    metas = [run_congress(current, current, log, now, legis, lis_map, current_ids, committees, plain)]

    # Global extras
    try:
        write(CONG / 'floor.json', {**cp.fetch_floor(now.date(), log), 'checked': now.isoformat(timespec='minutes') + 'Z'})
    except Exception as e:
        log.error('floor', str(e))
    try:
        counts, newest = cp.introduced_counts(current, log)
        recent = []
        for t in ('hr', 's'):
            for num in reversed(newest.get(t, [])[-5:]):
                try:
                    full = cb.fetch_bill_full(current, t, num, now.isoformat(timespec='seconds'))
                except Exception as e:
                    log.error('govinfo', f'introduced {t}{num}: {e}')
                    continue
                if not full:
                    continue
                d = full.get('detail', {})
                recent.append({'id': f'{t}{num}', 'label': f'{cc.TYPE_LABEL[t]} {num}', 'title': full['displayTitle'],
                               'introduced': full['introduced'], 'sponsor': full.get('sponsor'),
                               'policyArea': full.get('policyArea', ''),
                               'summary': (full.get('crs') or {}).get('summary', ''),
                               'latestAction': full.get('latestAction', {}),
                               'url': cb.congress_gov_url(current, t, num), 'committees': [c['name'] for c in d.get('committees', [])]})
        recent.sort(key=lambda r: r['introduced'], reverse=True)
        if counts:
            write(CONG / 'introduced.json', {'congress': current, 'counts': counts, 'total': sum(counts.values()),
                                             'source': f'https://www.govinfo.gov/bulkdata/BILLSTATUS/{current}',
                                             'checked': now.isoformat(timespec='minutes') + 'Z', 'recent': recent[:10]})
    except Exception as e:
        log.error('govinfo', f'introduced: {e}')
    zmeta = load(CONG / 'zip' / 'meta.json', {})
    if not zmeta or (now - dt.datetime.fromisoformat(zmeta['built'].rstrip('Z'))).days >= 30:
        try:
            lab = cp.build_zip_map(CONG / 'zip', log)
            print(f'ZIP map: {lab or "unavailable"}')
        except Exception as e:
            log.error('zip', str(e))
    write_congresses(current)
    print('done' + ('' if metas[0]['ok'] else ' (with errors; see meta.json)'))


if __name__ == '__main__':
    sys.exit(main())
