"""One-off: save sample bio pages (NFL team site, college site, Grokipedia) so the bio parser can be written against real HTML."""
import re, pathlib, requests
OUT = pathlib.Path(__file__).parent / 'bios' / 'probe'
OUT.mkdir(parents=True, exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'}
log = []
def get(url, name):
    try:
        r = requests.get(url, headers=UA, timeout=30)
        log.append(f'{r.status_code} {len(r.text)} {url}')
        (OUT / name).write_text(r.text)
        return r.text if r.status_code == 200 else ''
    except Exception as e:
        log.append(f'ERR {url} {e!r}'); return ''
h = get('https://www.azcardinals.com/team/coaches-roster/', 'nfl_roster_ARI.html')
links = sorted(set(re.findall(r'href="(/team/coaches-roster/[a-z0-9-]+/?)"', h)))
log.append('ARI bio links: ' + ' '.join(links[:80]))
for slug in ('cristian-garcia', 'brent-jackson', 'teryl-austin'):
    l = next((x for x in links if slug in x), f'/team/coaches-roster/{slug}/')
    get('https://www.azcardinals.com' + l, f'nfl_bio_{slug}.html')
h = get('https://cyclones.com/sports/football/coaches', 'cfb_roster_isu.html')
blinks = sorted(set(re.findall(r'href="([^"]*/(?:roster/)?coaches/[^"]+)"', h)))
log.append('ISU bio links: ' + ' '.join(blinks[:80]))
for l in blinks[:3]:
    u = l if l.startswith('http') else 'https://cyclones.com' + l
    get(u, 'cfb_bio_' + re.sub(r'[^a-z0-9]+', '_', l.lower())[-40:] + '.html')
for n in ('Patrick_Graham', 'Cristian_Garcia', 'Kelvin_Sheppard', 'Jimmy_Lake', 'Tyson_Veidt'):
    get(f'https://grokipedia.com/page/{n}', f'grok_{n}.html')
(OUT / 'log.txt').write_text('\n'.join(log) + '\n')
print('\n'.join(log))
