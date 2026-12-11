"""Full bill records from govinfo.gov's free BILLSTATUS bulk data (no API key).

Everything here is copied from the official record. Nothing is estimated or generated:
  - legislative timeline (actions), committees, committee reports
  - CBO cost estimate links (title, date, URL as published)
  - every text version, with GPO links
  - cosponsors with party, subjects (CRS index terms), related bills, amendments
  - all CRS summary versions
"""
import re
import time
import xml.etree.ElementTree as ET

import congress_core as cc
from congress_core import fetch, txt

GOVINFO = 'https://www.govinfo.gov'
CG_TYPE = {'hr': 'house-bill', 's': 'senate-bill', 'hjres': 'house-joint-resolution',
           'sjres': 'senate-joint-resolution', 'hconres': 'house-concurrent-resolution',
           'sconres': 'senate-concurrent-resolution', 'hres': 'house-resolution', 'sres': 'senate-resolution'}


def kids(el, tag):
    return el.findall(tag) if el is not None else []


def ordinal(n):
    return f"{n}{'th' if 11 <= n % 100 <= 13 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def billstatus_url(congress, t, n):
    return f'{GOVINFO}/bulkdata/BILLSTATUS/{congress}/{t}/BILLSTATUS-{congress}{t}{n}.xml'


def congress_gov_url(congress, t, n):
    return f'https://www.congress.gov/bill/{ordinal(congress)}-congress/{CG_TYPE[t]}/{n}'


# Key steps a reader cares about. Everything else stays in the full action list.
KEY_TYPES = {'IntroReferral', 'Committee', 'Floor', 'President', 'BecameLaw', 'Veto', 'ResolvingDifferences', 'Discharge'}
KEY_TEXT = re.compile(r'(introduced|referred to|reported|hearings? held|ordered to be reported|passed|agreed to|'
                      r'failed|not agreed|presented to president|signed by president|became public law|vetoed|'
                      r'veto|override|conference|cloture|received in the|message on senate action|resolving differences|'
                      r'placed on .*calendar)', re.I)
SKIP_TEXT = re.compile(r'^(Motion to reconsider laid on the table|Considered under the provisions|DEBATE -|The House proceeded|'
                       r'POSTPONED PROCEEDINGS|Mr\. |Ms\. |Mrs\. |The Chair |UNFINISHED BUSINESS|The previous question|'
                       r'Pursuant to |At the conclusion of debate)', re.I)


def parse_actions(b):
    out, seen = [], set()
    for a in kids(b.find('actions'), 'item'):
        date, text = txt(a, 'actionDate'), re.sub(r'\s+', ' ', txt(a, 'text'))
        if not date or not text:
            continue
        sig = (date, text.lower()[:120])
        if sig in seen:
            continue
        seen.add(sig)
        typ = txt(a, 'type')
        src = txt(a, 'sourceSystem/name')
        chamber = 'House' if 'House' in src else 'Senate' if 'Senate' in src else ''
        if not chamber:
            chamber = 'House' if re.search(r'\bin (the )?House\b', text) else 'Senate' if re.search(r'\bin (the )?Senate\b', text) else ''
        votes = [{'roll': txt(v, 'rollNumber'), 'chamber': txt(v, 'chamber'), 'url': txt(v, 'url')}
                 for v in kids(a.find('recordedVotes'), 'recordedVote')]
        key = typ in KEY_TYPES and bool(KEY_TEXT.search(text)) and not SKIP_TEXT.match(text)
        out.append({'date': date, 'time': txt(a, 'actionTime'), 'text': text, 'type': typ, 'chamber': chamber,
                    'code': txt(a, 'actionCode'), 'key': key, 'votes': votes})
    out.sort(key=lambda x: (x['date'], x['time'] or ''))
    # always keep the first and last as key steps
    if out:
        out[0]['key'] = True
        out[-1]['key'] = True
    return out[-400:]


def parse_committees(b):
    out = []
    for c in kids(b.find('committees'), 'item'):
        acts = [{'name': txt(a, 'name'), 'date': txt(a, 'date')[:10]} for a in kids(c.find('activities'), 'item')]
        subs = [txt(s, 'name') for s in kids(c.find('subcommittees'), 'item') if txt(s, 'name')]
        out.append({'name': txt(c, 'name'), 'chamber': txt(c, 'chamber'), 'code': txt(c, 'systemCode'),
                    'activities': acts, 'subcommittees': subs})
    return out


def report_link(citation):
    m = re.match(r'([HS])\.\s*Rept\.\s*(\d+)-(\d+)', citation or '')
    if not m:
        return ''
    ch = 'house-report' if m.group(1) == 'H' else 'senate-report'
    return f'https://www.congress.gov/congressional-report/{ordinal(int(m.group(2)))}-congress/{ch}/{m.group(3)}/1'


def parse_text_versions(b):
    out = []
    for v in kids(b.find('textVersions'), 'item'):
        pkg = ''
        for f in kids(v.find('formats'), 'item'):
            m = re.search(r'(BILLS-\d+[a-z]+\d+[a-z]+)', txt(f, 'url'))
            if m:
                pkg = m.group(1)
                break
        if not pkg:
            continue
        out.append({'type': txt(v, 'type'), 'date': txt(v, 'date')[:10], 'package': pkg,
                    'details': f'{GOVINFO}/app/details/{pkg}',
                    'pdf': f'{GOVINFO}/content/pkg/{pkg}/pdf/{pkg}.pdf',
                    'html': f'{GOVINFO}/content/pkg/{pkg}/html/{pkg}.htm'})
    out.sort(key=lambda v: v['date'] or '9999')
    return out


def parse_cbo(b):
    return [{'title': txt(c, 'title'), 'date': txt(c, 'pubDate')[:10], 'url': txt(c, 'url'),
             'description': re.sub(r'\s+', ' ', txt(c, 'description'))}
            for c in kids(b.find('cboCostEstimates'), 'item') if txt(c, 'url')]


def parse_cosponsors(b):
    lst, by_party, original = [], {}, 0
    for c in kids(b.find('cosponsors'), 'item'):
        withdrawn = txt(c, 'sponsorshipWithdrawnDate')
        item = {'id': txt(c, 'bioguideId'), 'name': txt(c, 'fullName'), 'party': txt(c, 'party'),
                'state': txt(c, 'state'), 'district': txt(c, 'district'), 'date': txt(c, 'sponsorshipDate'),
                'original': txt(c, 'isOriginalCosponsor').lower() == 'true', 'withdrawn': withdrawn}
        lst.append(item)
        if not withdrawn:
            by_party[item['party'] or '?'] = by_party.get(item['party'] or '?', 0) + 1
            original += item['original']
    return lst, by_party, original


def parse_related(b):
    out = []
    for r in kids(b.find('relatedBills'), 'item'):
        t, n = txt(r, 'type').lower(), txt(r, 'number')
        if t not in cc.TYPE_LABEL or not n.isdigit():
            continue
        rels = sorted({txt(d, 'type') for d in kids(r.find('relationshipDetails'), 'item') if txt(d, 'type')})
        out.append({'id': f'{t}{n}', 'congress': int(txt(r, 'congress') or 0), 'label': f'{cc.TYPE_LABEL[t]} {n}',
                    'title': txt(r, 'title'), 'relationship': rels,
                    'latestAction': txt(r, 'latestAction/text')})
    return out[:40]


def parse_amendments(b, congress):
    items = []
    for a in kids(b.find('amendments'), 'amendment'):
        typ, num = txt(a, 'type').lower(), txt(a, 'number')
        ch = 'house-amendment' if typ.startswith('h') else 'senate-amendment'
        items.append({'label': f"{'H.Amdt.' if typ.startswith('h') else 'S.Amdt.'} {num}",
                      'purpose': re.sub(r'\s+', ' ', txt(a, 'purpose') or txt(a, 'description')),
                      'date': txt(a, 'submittedDate')[:10] or txt(a, 'proposedDate')[:10],
                      'latest': txt(a, 'latestAction/text'),
                      'url': f'https://www.congress.gov/amendment/{ordinal(congress)}-congress/{ch}/{num}'})
    return {'count': len(items), 'items': items[:60]}


def law_links(b, congress):
    out = []
    for l in kids(b.find('laws'), 'item'):
        typ, num = txt(l, 'type') or 'Public Law', txt(l, 'number')
        m = re.match(r'(\d+)-(\d+)', num)
        if not m:
            continue
        kind = 'pvtl' if typ.lower().startswith('private') else 'publ'
        pkg = f'PLAW-{m.group(1)}{kind}{m.group(2)}'
        out.append({'label': f'{typ} {num}', 'details': f'{GOVINFO}/app/details/{pkg}',
                    'pdf': f'{GOVINFO}/content/pkg/{pkg}/pdf/{pkg}.pdf'})
    return out


def crs_versions(b):
    out = []
    for s in kids(b.find('summaries'), 'summary'):
        out.append({'version': txt(s, 'actionDesc') or cc.VERSION_NAME.get(txt(s, 'versionCode'), ''),
                    'date': txt(s, 'actionDate'), 'updated': txt(s, 'updateDate')[:10]})
    return sorted(out, key=lambda x: x['date'])


def fetch_bill_full(congress, t, n, now_iso):
    """Core fields (same shape as before, so existing pages keep working) plus the full record."""
    url = billstatus_url(congress, t, n)
    raw = fetch(url, accept='application/xml')
    time.sleep(0.15)
    if not raw or b'<billStatus' not in raw[:500]:
        return None
    root = ET.fromstring(raw)
    b = root.find('bill')
    if b is None:
        return None
    # --- the fields the existing pipeline already used (identical logic) ---
    titles = [(txt(i, 'titleType'), txt(i, 'title')) for i in kids(b.find('titles'), 'item')]
    official = ''
    for want in ('Official Title as Introduced', 'Official Title'):
        official = next((tt for ty, tt in titles if ty.startswith(want)), '')
        if official:
            break
    display = txt(b, 'title')
    sp = (kids(b.find('sponsors'), 'item') or [None])[0]
    la = b.find('latestAction')
    cos_list, cos_party, cos_original = parse_cosponsors(b)
    out = {
        'officialTitle': official or display,
        'displayTitle': display,
        'introduced': txt(b, 'introducedDate'),
        'policyArea': txt(b, 'policyArea/name') or txt(b, 'subjects/policyArea/name'),
        'sponsor': {'name': txt(sp, 'fullName'), 'party': txt(sp, 'party'), 'state': txt(sp, 'state'),
                    'district': txt(sp, 'district'), 'id': txt(sp, 'bioguideId')} if sp is not None else None,
        'cosponsors': sum(1 for c in cos_list if not c['withdrawn']),
        'latestAction': {'actionDate': txt(la, 'actionDate'), 'text': txt(la, 'text')} if la is not None else {},
        'laws': [f"{txt(l, 'type') or 'Public Law'} {txt(l, 'number')}".strip() for l in kids(b.find('laws'), 'item')],
    }
    sums = kids(b.find('summaries'), 'summary')
    if sums:
        sm = sorted(sums, key=lambda x: (txt(x, 'actionDate'), txt(x, 'updateDate')))[-1]
        plain, bullets, heading = cc.crs_to_plain(txt(sm, 'text'))
        if plain:
            out['crs'] = {'summary': plain, 'bullets': bullets, 'heading': heading,
                          'version': txt(sm, 'actionDesc') or cc.VERSION_NAME.get(txt(sm, 'versionCode'), ''),
                          'versionDate': txt(sm, 'actionDate')}
    if 'crs' not in out:
        out['fallback'] = {'summary': cc.title_to_plain(out['officialTitle'], t),
                           'bullets': cc.section_headings(b, congress, t, n)}
    # --- the full record ---
    texts = parse_text_versions(b)
    out['detail'] = {
        'originChamber': txt(b, 'originChamber'),
        'updateDate': txt(b, 'updateDateIncludingText') or txt(b, 'updateDate'),
        'titles': [{'type': ty, 'title': tt} for ty, tt in titles][:30],
        'shortTitles': list(dict.fromkeys(tt for ty, tt in titles if 'Short Title' in ty))[:6],
        'actions': parse_actions(b),
        'committees': parse_committees(b),
        'committeeReports': [{'citation': txt(r, 'citation'), 'url': report_link(txt(r, 'citation'))}
                             for r in kids(b.find('committeeReports'), 'item') if txt(r, 'citation')],
        'cbo': parse_cbo(b),
        'textVersions': texts,
        'subjects': [txt(s, 'name') for s in kids(b.find('subjects/legislativeSubjects'), 'item') if txt(s, 'name')],
        'cosponsorList': cos_list,
        'cosponsorParty': cos_party,
        'cosponsorsOriginal': cos_original,
        'relatedBills': parse_related(b),
        'amendments': parse_amendments(b, congress),
        'lawLinks': law_links(b, congress),
        'crsVersions': crs_versions(b),
        'source': {'org': 'U.S. Government Publishing Office (govinfo.gov), BILLSTATUS bulk data',
                   'url': url, 'retrieved': now_iso},
    }
    return out


# ---------------------------------------------------------------- status from the official record
PASS_RE = re.compile(r'^(Passed/agreed to in|Passed) (House|Senate)\b', re.I)
FAIL_RE = re.compile(r'^Failed of passage/not agreed to in (House|Senate)\b', re.I)


def official_steps(detail):
    """Dates a bill passed each chamber, was presented, signed or vetoed — from the action list."""
    steps = {}
    for a in (detail or {}).get('actions', []):
        t = a['text']
        m = PASS_RE.match(t)
        if m:
            steps.setdefault(f'passed{m.group(2).title()}', a['date'])
        m = FAIL_RE.match(t)
        if m:
            steps[f'failed{m.group(1).title()}'] = a['date']
        if re.match(r'^Presented to President', t, re.I):
            steps['presented'] = a['date']
        if re.match(r'^Signed by President', t, re.I) or a['type'] == 'BecameLaw' or re.match(r'^Became Public Law', t, re.I):
            steps.setdefault('enacted', a['date'])
        if re.match(r'^Vetoed by President', t, re.I):
            steps['vetoed'] = a['date']
        if re.search(r'veto (overridden|override)', t, re.I) and 'failed' not in t.lower():
            steps.setdefault('overrideAttempt', a['date'])
    return steps


def official_status(t, base_status, steps, laws):
    """Prefer the official action record; fall back to the roll-call-based status."""
    if laws or steps.get('enacted'):
        return 'Became Law'
    if steps.get('vetoed'):
        return 'Vetoed'
    if steps.get('presented'):
        return 'Sent to President'
    h = bool(steps.get('passedHouse')) or base_status in ('Passed House', 'Passed Congress')
    s = bool(steps.get('passedSenate')) or base_status in ('Passed Senate', 'Passed Congress')
    if t in ('hres', 'sres'):
        return 'Adopted' if (h or s) else base_status
    if h and s:
        return 'Adopted' if t in ('hconres', 'sconres') else 'Passed Congress'
    rank = ['Pending', 'Failed', 'Passed Senate', 'Passed House', 'Passed Congress', 'Adopted',
            'Sent to President', 'Vetoed', 'Became Law']
    cands = [base_status if base_status in rank else 'Pending']
    if h:
        cands.append('Passed House')
    if s:
        cands.append('Passed Senate')
    return max(cands, key=rank.index)


# Text versions that can change a bill's wording. Reprints (referred, received, placed on calendar)
# and the enrolled copy (the same text Congress already passed) don't.
SUBSTANTIVE = {'rh', 'rs', 'eh', 'es', 'eah', 'eas', 'ath', 'ats', 'rah', 'ras', 'cph', 'cps'}


def version_code(pkg):
    m = re.match(r'BILLS-\d+[a-z]+?\d+([a-z]+)$', pkg or '')
    return m.group(1) if m else ''


AMENDED = re.compile(r'as amended|with an amendment|with amendments|amendment in the nature of a substitute|'
                     r'(amendment|amdt\.).{0,80}(agreed to|adopted)|concur(red)? .{0,40}amendment', re.I)


def summary_staleness(crs, texts, actions=None):
    """Warn only when the official record shows the bill was amended after the version CRS summarized
    and a newer text version exists. A bill that passed unchanged gets a new print, not new wording."""
    if not crs or not texts:
        return None
    sdate = crs.get('versionDate', '')
    if not sdate or re.search(r'public law|enrolled', crs.get('version', ''), re.I):
        return None
    try:
        import datetime as _dt
        cutoff = (_dt.date.fromisoformat(sdate[:10]) + _dt.timedelta(days=3)).isoformat()
    except ValueError:
        return None
    newer = [v for v in texts if v.get('date') and v['date'] > cutoff and version_code(v.get('package')) in SUBSTANTIVE]
    if not newer:
        return None
    if actions is not None and not any(a.get('date', '') >= sdate[:10] and AMENDED.search(a.get('text', '')) for a in actions):
        return None
    v = newer[-1]
    return {'summaryVersion': crs.get('version', ''), 'summaryDate': sdate,
            'latestText': v['type'], 'latestTextDate': v['date']}
