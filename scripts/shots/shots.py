"""Fresh home-page screenshots of the live tools (1280x800, the size the tool cards use).
Run in GitHub Actions, where the team-logo CDN and Google Fonts are reachable."""
import pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
BASE = 'https://sethmitzel.com'
which = set(sys.argv[1:]) or {'coaching', 'playoff'}


def settle(pg, ms=2500):
    pg.wait_for_load_state('networkidle')
    pg.wait_for_timeout(ms)


with sync_playwright() as p:
    b = p.chromium.launch()
    if 'coaching' in which:
        pg = b.new_page(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
        pg.goto(f'{BASE}/coaching-staff-builder.html?team=KC&nowiz'); settle(pg)
        if pg.locator('#csb-wiz:not([hidden])').count():
            pg.evaluate("() => { const w = document.querySelector('#csb-wiz'); if (w) w.hidden = true; document.body.classList.remove('csb-wiz-on'); }")
        if pg.locator('#csb-team').count():
            pg.select_option('#csb-team', 'KC')
        pg.click('[data-act="load-current"]'); settle(pg, 3000)
        top = pg.evaluate("() => { const n = document.querySelector('.csb-top'); return n ? n.getBoundingClientRect().height : 0; }")
        pg.evaluate(f'() => window.scrollTo(0, {int(top)})'); pg.wait_for_timeout(800)
        pg.screenshot(path=str(ROOT / 'shot-coaching-staff.png'))
        print('coaching shot saved')
    if 'playoff' in which:
        pg = b.new_page(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
        pg.goto(f'{BASE}/playoff-predictor.html'); settle(pg, 3000)
        y = pg.evaluate("() => { const w = document.querySelector('#pp-weeks'); return w ? w.getBoundingClientRect().top + scrollY - 110 : 0; }")
        pg.evaluate(f'() => window.scrollTo(0, {max(0, int(y))})'); pg.wait_for_timeout(800)
        pg.screenshot(path=str(ROOT / 'shot-playoff-predictor.png'))
        print('playoff shot saved')
    b.close()
