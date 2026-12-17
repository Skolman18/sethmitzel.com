"""Congress Tracker "live now" check (runs every 15 minutes in GitHub Actions; stdlib only).

Writes congress/live.json with what is happening right now, straight from official sources:
  House floor   clerk.house.gov floor-proceedings RSS (in session / recess / adjourned + latest action)
  Senate floor  senate.gov floor proceedings page (convened / adjourned / scheduled time)
  Hearings      senate.gov committee hearings XML and the House committee repository calendar

The file is only rewritten when its content changes (the "checked" stamp aside), so quiet
periods don't create commits.
"""
import datetime as dt
import html
import json
import pathlib
import re
import urllib.request
import xml.etree.ElementTree as ET
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'congress' / 'live.json'
ET_TZ = ZoneInfo('America/New_York')
UA = 'Mozilla/5.0 (compatible; SethMitzel.com Congress Tracker; +https://sethmitzel.com)'

BILL_RE = re.compile(r'\b(H\.\s?R\.|H\.\s?Res\.|H\.\s?J\.\s?Res\.|H\.\s?Con\.\s?Res\.|S\.\s?J\.\s?Res\.|S\.\s?Con\.\s?Res\.|S\.\s?Res\.|S\.)\s?(\d+)\b')
PREFIX = {'H.R.': 'hr', 'H.Res.': 'hres', 'H.J.Res.': 'hjres', 'H.Con.Res.': 'hconres',
          'S.J.Res.': 'sjres', 'S.Con.Res.': 'sconres', 'S.Res.': 'sres', 'S.': 's'}


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read()


def text(s):
    s = re.sub(r'<(script|style)\b.*?</\1>', ' ', s, flags=re.S | re.I)
    s = re.sub(r'<br\s*/?>|</p>|</td>|</tr>|</div>|</li>', '\n', s, flags=re.I)
    s = html.unescape(re.sub(r'<[^>]+>', ' ', s))
    return re.sub(r'[ \t\r\f\v]+', ' ', s)


def bill_ids(s):
    out = []
    for pre, num in BILL_RE.findall(s or ''):
        k = PREFIX.get(pre.replace(' ', ''))
        if k and f'{k}{num}' not in out:
            out.append(f'{k}{num}')
    return out


ABBR = re.compile(r'(\b[A-Z]\.|\bRes\.|\bCon\.|\bJ\.|\bMr\.|\bMs\.|\bMrs\.|\bDr\.|\bNo\.|\bSec\.|\bU\.S\.|\bv\.)$')


def first_sentence(s, n=260):
    """First sentence, without cutting inside "H.R. 185" or "U.S." style abbreviations."""
    s = re.sub(r'\s+', ' ', s or '').strip()
    for m in re.finditer(r'[.!?](?=\s+[A-Z"“(]|$)', s):
        head = s[:m.end()]
        if len(head) > 40 and not ABBR.search(head):
            s = head
            break
    return s if len(s) <= n else s[:n - 1].rsplit(' ', 1)[0] + '…'


def house_floor(now):
    root = ET.fromstring(fetch('https://clerk.house.gov/Home/Feed'))
    items = []
    for it in root.iter('item'):
        try:
            t = dt.datetime.strptime(it.findtext('pubDate', '').strip(), '%a, %d %b %Y %H:%M:%S %z').astimezone(ET_TZ)
        except ValueError:
            continue
        items.append((t, html.unescape(it.findtext('description', '') or '').strip()))
    items.sort(key=lambda x: x[0], reverse=True)
    out = {'status': 'not_in_session', 'watch': 'https://live.house.gov/', 'source': 'https://clerk.house.gov/FloorSummary'}
    if not items:
        return out
    t, desc = items[0]
    today = t.date() == now.date() or (now - t) < dt.timedelta(hours=10)
    low = desc.lower()
    if 'adjourn' in low:
        status = 'adjourned'
    elif re.search(r'\brecess(ed)?\b|declared the house in recess', low) and 'reconven' not in low:
        status = 'recess'
    else:
        status = 'in_session'
    if not today:
        status = 'not_in_session'
    # the most recent action that names a bill tells us what the House is working on
    bills, topic = [], ''
    for ti, d in items[:25]:
        if (t - ti) > dt.timedelta(hours=8):
            break
        b = bill_ids(d)
        if b:
            bills, topic = b, d
            break
    out.update(status=status, since=items[-1][0].isoformat() if today else '', updated=t.isoformat(),
               latest=first_sentence(desc), bills=bills, topic=first_sentence(topic))
    return out


def senate_floor(now):
    page = text(fetch('https://www.senate.gov/legislative/floor_activity_pail.htm').decode('utf-8', 'replace'))
    out = {'status': 'not_in_session', 'watch': 'https://www.senate.gov/legislative/floor_activity_pail.htm',
           'source': 'https://www.senate.gov/legislative/floor_activity_pail.htm'}
    label = now.strftime('%A, %b ') + str(now.day) + now.strftime(', %Y')
    i = page.find(label)
    if i < 0:
        return out
    block = page[i:i + 600].split('Previous Meeting')[0]
    block = re.sub(r'\s+', ' ', block)
    m = re.search(r'Convene at ([\d:]+\s*[ap]\.?m\.?)', block, re.I)
    if re.search(r'adjourned', block, re.I):
        out['status'] = 'adjourned'
    elif re.search(r'convened', block, re.I):
        out['status'] = 'in_session'
    elif m:
        out['status'] = 'scheduled'
        out['convene'] = m.group(1)
    out['note'] = block.replace(label, '').strip()[:200]
    return out


def when(date_s, time_s):
    try:
        return dt.datetime.strptime(f'{date_s} {time_s.strip().upper()}', '%Y-%m-%d %I:%M %p').replace(tzinfo=ET_TZ)
    except ValueError:
        try:
            return dt.datetime.strptime(f'{date_s} {time_s.strip()}', '%Y-%m-%d %H:%M:%S').replace(tzinfo=ET_TZ)
        except ValueError:
            return None


def senate_hearings(now):
    root = ET.fromstring(fetch('https://www.senate.gov/general/committee_schedules/hearings.xml'))
    out = []
    for m in root.iter('meeting'):
        g = lambda k: re.sub(r'\s+', ' ', (m.findtext(k) or '')).strip()  # noqa: E731
        start = when(g('date_iso_8601'), g('time_iso_8601') or g('time'))
        if not start or start.date() < now.date() or start.date() > now.date() + dt.timedelta(days=7):
            continue
        typ = g('type')
        out.append({'chamber': 'Senate', 'id': 's' + g('identifier'), 'committee': g('committee'), 'sub': g('sub_cmte'),
                    'title': first_sentence(g('matter'), 220), 'start': start.isoformat(), 'room': g('room'),
                    'closed': 'closed' in typ.lower(), 'type': typ, 'url': g('video_url') or
                    'https://www.senate.gov/committees/hearings_meetings.htm', 'bills': bill_ids(g('matter'))})
    return out


def house_hearings(now):
    out = []
    for d in range(0, 4):
        day = now.date() + dt.timedelta(days=d)
        url = f'https://docs.house.gov/Committee/Calendar/ByDay.aspx?DayID={day:%m%d%Y}'
        try:
            page = fetch(url).decode('utf-8', 'replace')
        except Exception as e:  # noqa: BLE001
            print(f'  house calendar {day}: {e}')
            continue
        for row in re.findall(r'<tr[^>]*>(.*?)</tr>', page, re.S | re.I):
            m = re.search(r'ByEvent\.aspx\?EventID=(\d+)"[^>]*>(.*?)</a>', row, re.S)
            if not m:
                continue
            cells = [re.sub(r'\s+', ' ', text(c)).strip() for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S | re.I)]
            title = re.sub(r'\s+', ' ', text(m.group(2))).strip().strip('"“”')
            first = cells[0] if cells else ''
            committee = first.replace(re.sub(r'\s+', ' ', text(m.group(2))).strip(), '').replace('(Rescheduled)', '').replace('(Postponed)', '').strip()
            tm = next((c for c in cells[1:] if re.match(r'\d{1,2}:\d{2}\s*[AP]M', c, re.I)), '')
            start = when(day.isoformat(), tm) if tm else None
            if not start or 'postponed' in first.lower() or 'cancel' in first.lower():
                continue
            out.append({'chamber': 'House', 'id': 'h' + m.group(1), 'committee': committee, 'sub': '', 'title': first_sentence(title, 220),
                        'start': start.isoformat(), 'room': cells[-1] if len(cells) > 2 else '', 'closed': '(closed)' in title.lower(),
                        'type': 'Hearing', 'url': f'https://docs.house.gov/Committee/Calendar/ByEvent.aspx?EventID={m.group(1)}',
                        'bills': bill_ids(title)})
    return out


def main():
    now = dt.datetime.now(ET_TZ)
    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    data = {'errors': {}}
    for key, fn in (('house', house_floor), ('senate', senate_floor)):
        try:
            data[key] = fn(now)
        except Exception as e:  # noqa: BLE001
            print(f'! {key}: {e}')
            data['errors'][key] = str(e)[:200]
            data[key] = old.get(key, {})
    hearings = []
    for key, fn in (('senateHearings', senate_hearings), ('houseHearings', house_hearings)):
        try:
            hearings += fn(now)
        except Exception as e:  # noqa: BLE001
            print(f'! {key}: {e}')
            data['errors'][key] = str(e)[:200]
            hearings += [h for h in old.get('hearings', []) if h.get('chamber') == ('Senate' if key.startswith('s') else 'House')]
    data['hearings'] = sorted(hearings, key=lambda h: (h['start'], h['chamber']))
    same = {k: v for k, v in old.items() if k != 'checked'} == data
    data['checked'] = now.isoformat(timespec='minutes')
    # always refresh at least hourly so the page can tell the data is current
    stale = not old.get('checked') or (now - dt.datetime.fromisoformat(old['checked'])) > dt.timedelta(minutes=55)
    if not same or stale:
        OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
        print('live.json updated')
    print(json.dumps({k: data[k] for k in ('house', 'senate')}, indent=1)[:1500], f'\n{len(hearings)} hearings')


if __name__ == '__main__':
    main()
