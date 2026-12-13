"""Match every FBS school in coaching-staffs.json to its ESPN team id, so the page can show college logos.
Writes coaching-cfb-logos.json: {"built": date, "ids": {"Georgia Bulldogs": "61", ...}, "colors": {"Georgia Bulldogs": ["#ba0c2f", "#000000"], ...}, "missing": [...]}.
Runs in GitHub Actions (ESPN's API isn't reachable from everywhere)."""
import json, re, datetime, requests

ROOT = __file__.rsplit('/scripts/', 1)[0]
ours = [t['t'] for t in json.load(open(f'{ROOT}/coaching-staffs.json'))['cfb']]
url = 'https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams'
r = requests.get(url, params={'limit': 2000}, timeout=60, headers={'User-Agent': 'sethmitzel.com coaching staff builder'})
r.raise_for_status()
teams = [x['team'] for x in r.json()['sports'][0]['leagues'][0]['teams']]

def norm(s):
    s = s.lower().replace('&', ' and ').replace('é', 'e')
    s = re.sub(r"\bst\b\.?", 'state', s)
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

by, info = {}, {t['id']: t for t in teams}
def hexc(v):
    v = (v or '').strip().lstrip('#').lower()
    return '#' + v if re.fullmatch(r'[0-9a-f]{6}', v) else None
for t in teams:
    for k in (t.get('displayName'), f"{t.get('location', '')} {t.get('name', '')}", f"{t.get('shortDisplayName', '')} {t.get('name', '')}"):
        if k: by.setdefault(norm(k), t['id'])
ALIAS = {
    'Miami RedHawks': 'Miami (OH) RedHawks', 'Hawaii Rainbow Warriors': "Hawai'i Rainbow Warriors",
    'Appalachian State Mountaineers': 'App State Mountaineers', 'Louisiana Ragin\' Cajuns': "Louisiana Ragin' Cajuns",
    'Louisiana–Monroe Warhawks': 'UL Monroe Warhawks', 'UL Monroe Warhawks': 'UL Monroe Warhawks', 'Sam Houston Bearkats': 'Sam Houston Bearkats', 'San José State Spartans': 'San José State Spartans',
}
ids, missing = {}, []
for name in ours:
    k = norm(ALIAS.get(name, name))
    tid = by.get(k)
    if not tid:   # last resort: unique ESPN team whose display name ends with our nickname and starts with our first word
        words = k.split()
        cand = [v for kk, v in by.items() if kk.split()[:1] == words[:1] and kk.split()[-1:] == words[-1:]]
        tid = cand[0] if len(set(cand)) == 1 else None
    if tid: ids[name] = tid
    else: missing.append(name)
colors = {}
for name, tid in ids.items():
    t = info.get(tid, {})
    c1, c2 = hexc(t.get('color')), hexc(t.get('alternateColor'))
    if c1: colors[name] = [c1, c2 or c1]
json.dump({'built': datetime.date.today().isoformat(), 'ids': ids, 'colors': colors, 'missing': missing},
          open(f'{ROOT}/coaching-cfb-logos.json', 'w'), indent=0, ensure_ascii=False)
print(f'{len(ids)} matched, {len(missing)} missing: {missing}')
