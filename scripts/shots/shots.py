"""Fresh home-page screenshots of every tool card (1280x720 = the cards' 16:9 frame).
Run in GitHub Actions, where the team-logo CDN, Google Fonts and the outside apps are reachable.
python scripts/shots/shots.py            -> every card
python scripts/shots/shots.py coaching   -> just the named ones (keys in SHOTS)
"""
import pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
BASE = 'https://sethmitzel.com'
W, H = 1280, 720


def settle(pg, ms=2500):
    try:
        pg.wait_for_load_state('networkidle', timeout=20000)
    except Exception:
        pass
    pg.wait_for_timeout(ms)


def scroll_to(pg, sel, pad=110):
    y = pg.evaluate(f"() => {{ const n = document.querySelector({sel!r}); return n ? n.getBoundingClientRect().top + scrollY - {pad} : 0; }}")
    pg.evaluate(f'() => window.scrollTo(0, {max(0, int(y))})'); pg.wait_for_timeout(800)


def coaching(pg):
    pg.goto(f'{BASE}/coaching-staff-builder.html?team=KC&nowiz'); settle(pg)
    pg.evaluate("() => { const w = document.querySelector('#csb-wiz'); if (w) w.hidden = true; document.body.classList.remove('csb-wiz-on'); }")
    if pg.locator('#csb-team').count():
        pg.select_option('#csb-team', 'KC')
    pg.click('[data-act="load-current"]'); settle(pg, 3000)
    top = pg.evaluate("() => { const n = document.querySelector('.csb-top'); return n ? n.getBoundingClientRect().height : 0; }")
    pg.evaluate(f'() => window.scrollTo(0, {int(top)})'); pg.wait_for_timeout(800)


def playoff(pg):
    pg.goto(f'{BASE}/playoff-predictor.html'); settle(pg, 3000)
    scroll_to(pg, '#pp-weeks')


def page(url, ms=2500):
    def go(pg):
        pg.goto(url if url.startswith('http') else f'{BASE}/{url}'); settle(pg, ms)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)   # close any first-visit pop-up
    return go


# key: (file, how to get the page ready)
SHOTS = {
    'sales-tax': ('shot-sales-tax.png', page('https://sales-tax-ledger.lovable.app', 4000)),
    'tax-watch': ('shot-tax-watch.png', page('tax/')),
    'mortgage': ('shot-mortgage.png', page('mortgage.html')),
    'true-pay': ('shot-true-pay.png', page('true-pay.html')),
    'sports-book': ('shot-sports-book.png', page('sports-book/', 3000)),
    'playoff': ('shot-playoff-predictor.png', playoff),
    'coaching': ('shot-coaching-staff.png', coaching),
    'polls': ('shot-polls.png', page('polls/', 3000)),
    'road': ('shot-road-to-1216.png', page('road-to-1216.html', 3000)),
    'cabinet': ('shot-cabinet.png', page('cabinet-builder.html', 3000)),
    'congress': ('shot-congress.png', page('congress.html', 3000)),
    'elf': ('shot-elf-defense.png', page('elf-defense/', 3000)),
    'brick': ('shot-brick-breaker.png', page('brick-breaker.html')),
    'easytogive': ('shot-easytogive.png', page('https://easytogive.online', 4000)),
}

which = [k for k in sys.argv[1:] if k in SHOTS] or list(SHOTS)
with sync_playwright() as p:
    b = p.chromium.launch()
    for k in which:
        f, ready = SHOTS[k]
        pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=1)
        try:
            ready(pg)
            pg.screenshot(path=str(ROOT / f))
            print('saved', f)
        except Exception as e:   # keep the old picture if a page won't load
            print('KEPT', f, str(e).splitlines()[0][:160])
        pg.close()
    b.close()
