"""Congress Tracker front-page photos (runs in GitHub Actions; needs Pillow).

Downloads one public-domain photo per topic from Wikimedia Commons, crops it square,
and writes assets/congress-photos/{topic}.jpg plus congress/photos.json (credits).

Only files Commons marks as public domain (most are U.S. government works) are used.
A topic can pin an exact file ("pin"); otherwise the first search result that passes
the filters wins. Existing photos are kept unless the topic's spec changes, so re-runs
are cheap and a good pick never gets swapped out by accident.
"""
import hashlib
import io
import json
import pathlib
import re
import sys
import time
import urllib.parse
import urllib.request

from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'congress-photos'
META = ROOT / 'congress' / 'photos.json'
API = 'https://commons.wikimedia.org/w/api.php'
UA = 'SethMitzelCongressTracker/1.0 (https://sethmitzel.com/congress.html; github.com/Skolman18) python-urllib'
SIZE = 900

PD = ('public domain', 'no restrictions', 'cc0', 'pd')
BAD = re.compile(r'(map|logo|seal|flag of|diagram|chart|poster|painting|drawing|engraving|lithograph|'
                 r'illustration|stereograph|postcard|19\d\d|18\d\d|nara|lccn|portrait|official photo|'
                 r'\.djvu|\.pdf|\.ogg|\.ogv|\.webm|\.tif|\.svg|\.gif)', re.I)

# topic -> how to find it. "must" words (any) have to appear in the file title.
TOPICS = {
    'capitol':     {'pin': 'File:Capitol Building Full View.jpg'},
    'house':       {'q': ['United States House of Representatives chamber', 'House chamber United States Capitol'], 'must': ['house']},
    'senate':      {'q': ['United States Senate chamber Capitol', 'Senate floor United States Capitol'], 'must': ['senate']},
    'hearing':     {'q': ['congressional hearing room testifies committee', 'Senate committee hearing testifies'], 'must': ['hearing', 'testif']},
    'whitehouse':  {'q': ['White House north portico', 'White House Washington south lawn'], 'must': ['white house']},
    'defense':     {'pin': 'File:US Navy 030926-F-2828D-405 Aerial view of the Pentagon.jpg'},
    'foreign':     {'q': ['Harry S Truman Building State Department', 'State Department building Washington'], 'must': ['truman', 'state department']},
    'trade':       {'q': ['container ship port cranes cargo', 'Port of Long Beach container terminal'], 'must': ['port', 'container', 'cargo']},
    'health':      {'q': ['National Institutes of Health Clinical Center', 'NIH Clinical Center Bethesda'], 'must': ['nih', 'national institutes', 'clinical center']},
    'taxes':       {'q': ['Treasury Building Washington', 'United States Treasury Department building'], 'must': ['treasury']},
    'finance':     {'q': ['Marriner S. Eccles Federal Reserve Board Building', 'Federal Reserve building Washington'], 'must': ['eccles', 'federal reserve']},
    'agriculture': {'pin': 'File:Wheat harvest on the Palouse.jpg'},
    'immigration': {'q': ['border fence Mexico United States CBP', 'U.S. Border Patrol border wall'], 'must': ['border']},
    'energy':      {'q': ['wind turbines farm Department of Energy', 'high voltage transmission lines', 'oil pump jack'], 'must': ['wind', 'transmission', 'power', 'pump']},
    'environment': {'q': ['national wildlife refuge wetland Fish and Wildlife Service', 'river forest Forest Service'], 'must': ['refuge', 'wetland', 'river', 'forest']},
    'lands':       {'q': ['Grand Teton National Park NPS', 'Yellowstone National Park NPS photo'], 'must': ['national park', 'teton', 'yellowstone']},
    'crime':       {'q': ['J. Edgar Hoover Building FBI headquarters', 'Robert F. Kennedy Department of Justice Building'], 'must': ['fbi', 'hoover building', 'justice']},
    'law':         {'q': ['United States Supreme Court Building', 'Supreme Court building Washington front'], 'must': ['supreme court']},
    'education':   {'q': ['classroom students teacher Department of Education', 'elementary school classroom students'], 'must': ['classroom', 'school', 'students']},
    'transport':   {'q': ['interstate highway traffic interchange', 'Federal Highway Administration highway'], 'must': ['highway', 'interstate', 'interchange']},
    'science':     {'pin': 'File:The Earth seen from Apollo 17.jpg'},
    'veterans':    {'q': ['Arlington National Cemetery headstones', 'Arlington National Cemetery graves rows'], 'must': ['arlington']},
    'emergency':   {'q': ['FEMA disaster recovery flooding', 'FEMA hurricane damage response'], 'must': ['fema']},
    'housing':     {'q': ['suburban houses neighborhood aerial', 'residential neighborhood homes street'], 'must': ['house', 'home', 'neighborhood', 'residential']},
    'labor':       {'q': ['Frances Perkins Building Department of Labor', 'factory workers assembly line'], 'must': ['perkins', 'labor', 'worker', 'factory']},
    'sports':      {'q': ['college football stadium', 'football stadium crowd'], 'must': ['stadium']},
}


def get(url, tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            print(f'  retry {i + 1}: {e}')
            time.sleep(4 * (i + 1))
    raise RuntimeError(f'could not fetch {url}')


def api(**params):
    params.update(action='query', format='json', formatversion='2', maxlag='5')
    url = API + '?' + urllib.parse.urlencode(params)
    for i in range(4):
        raw = get(url)
        try:
            return json.loads(raw)
        except ValueError:
            print(f'  non-JSON reply ({len(raw)} bytes): {raw[:160]!r}')
            time.sleep(8 * (i + 1))
    raise RuntimeError('Commons API kept returning non-JSON')


def info_for(pages):
    out = []
    for p in pages:
        ii = (p.get('imageinfo') or [{}])[0]
        md = ii.get('extmetadata') or {}
        val = lambda k: re.sub(r'<[^>]+>', '', (md.get(k) or {}).get('value', '')).strip()  # noqa: E731
        out.append({'title': p['title'], 'w': ii.get('width', 0), 'h': ii.get('height', 0), 'thumb': ii.get('thumburl') or ii.get('url'),
                     'page': ii.get('descriptionurl', ''), 'license': val('LicenseShortName'), 'artist': val('Artist')[:120],
                     'credit': val('Credit')[:160], 'idx': p.get('index', 0)})
    return sorted(out, key=lambda x: x['idx'])


IIPROPS = dict(prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth='1400',
               iiextmetadatafilter='LicenseShortName|Artist|Credit')


def ok(c, must):
    t = c['title'].lower()
    if not any(w in c['license'].lower() for w in PD):
        return False
    if BAD.search(c['title']) or c['w'] < 1200 or c['h'] < 700:
        return False
    if c['h'] > c['w'] * 1.4:
        return False
    return not must or any(m in t for m in must)


def pick(spec):
    if spec.get('pin'):
        c = info_for(api(titles=spec['pin'], **IIPROPS)['query']['pages'])
        return c[0] if c and c[0].get('thumb') else None
    for q in spec['q']:
        try:
            res = api(generator='search', gsrnamespace='6', gsrlimit='25', gsrsearch=q, **IIPROPS)
        except Exception as e:  # noqa: BLE001
            print(f'  search failed: {e}')
            continue
        for c in info_for((res.get('query') or {}).get('pages', [])):
            if ok(c, spec.get('must')):
                return c
        time.sleep(1)
    return None


def square(data):
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGB')
    return ImageOps.fit(im, (SIZE, SIZE), Image.LANCZOS, centering=(0.5, 0.45))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    meta = json.loads(META.read_text()) if META.exists() else {}
    only = set(sys.argv[1:])
    t0 = time.time()
    for topic, spec in TOPICS.items():
        if time.time() - t0 > 600:
            print('time budget used up; the rest will be fetched on the next run')
            break
        sig = hashlib.sha1(json.dumps(spec, sort_keys=True).encode()).hexdigest()[:10]
        f = OUT / f'{topic}.jpg'
        if not only and f.exists() and meta.get(topic, {}).get('sig') == sig:
            continue
        if only and topic not in only:
            continue
        print(f'{topic}: searching')
        try:
            c = pick(spec)
        except Exception as e:  # noqa: BLE001
            print(f'  ! {topic}: {e}')
            continue
        if not c:
            print(f'  ! no public-domain photo found for {topic}')
            continue
        try:
            square(get(c['thumb'])).save(f, 'JPEG', quality=82, progressive=True)
        except Exception as e:  # noqa: BLE001
            print(f'  ! download failed: {e}')
            continue
        who = c['artist'] or c['credit'] or 'Wikimedia Commons'
        meta[topic] = {'file': f'assets/congress-photos/{topic}.jpg', 'title': c['title'][5:], 'source': c['page'],
                       'license': c['license'], 'credit': re.sub(r'\s+', ' ', who), 'sig': sig}
        print(f'  -> {c["title"]} ({c["license"]})')
        META.write_text(json.dumps(meta, indent=1, ensure_ascii=False))
        time.sleep(1)
    META.write_text(json.dumps(meta, indent=1, ensure_ascii=False))


if __name__ == '__main__':
    main()
