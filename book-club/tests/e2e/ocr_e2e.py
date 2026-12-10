"""Real OCR in the real app on synthetic 'photographed' pages: sideways, angled, dim, two-page spread.
Word accuracy = share of the true words found in order (difflib matching blocks). Runs Tesseract.js in Chrome."""
import os, pathlib
HERE = pathlib.Path(__file__).resolve().parent
REPO = str(HERE.parents[2])
DEPS_DIR = os.environ.get('BC_DEPS', '/tmp/bcdeps/node_modules')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
os.chdir(HERE)

import json, re, subprocess, time, difflib
from playwright.sync_api import sync_playwright
from mock import DB, install
srv = subprocess.Popen(['python3', '-m', 'http.server', '8765'], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
BASE = 'http://localhost:8765/book-club/'
T = json.load(open('synth/truth.json'))
words = lambda s: re.findall(r"[a-z]+", s.lower())
def acc(got, truth):
    a, b = words(truth), words(got)
    m = difflib.SequenceMatcher(None, a, b, autojunk=False)
    return sum(x.size for x in m.get_matching_blocks()) / len(a)
fails, results = [], {}
def check(c, msg): print(('  ok  ' if c else '  FAIL ') + msg); (None if c else fails.append(msg))

with sync_playwright() as pw:
    db = DB(); b = pw.chromium.launch(executable_path=CHROME)
    ctx = b.new_context(viewport={'width': 1360, 'height': 1000}); install(ctx, db); pg = ctx.new_page()
    pg.goto(BASE); pg.fill('input[name=u]', 'sethmitzel'); pg.fill('input[name=p]', 'secret123'); pg.click('#gate button[type=submit]'); pg.wait_for_selector('.bc-hero')
    bid = db.t['books'][0]['id']

    def load(img, n=1):
        pg.goto(BASE + '#/'); pg.wait_for_selector('.bc-hero'); pg.goto(BASE + f'#/scan?book={bid}'); pg.wait_for_selector('#sc-files', state='attached')
        pg.evaluate("1")
        # clear any pages left in the scan session
        while pg.locator('[data-del]').count(): pg.locator('[data-del]').first.click()
        pg.set_input_files('#sc-files', f'synth/{img}.jpg'); pg.wait_for_selector('#sc-thumbs img')
    def read_all(boost=True):
        if not boost: pg.uncheck('#sc-enh')
        pg.click('#sc-read')
        n = pg.locator('[data-tx]').count()
        for i in range(n): pg.wait_for_selector(f'[data-tx="{i}"]:not([disabled])', timeout=180000)
        out = [pg.input_value(f'[data-tx="{i}"]') for i in range(n)]
        pg.click('#rd-back'); pg.wait_for_selector('#sc-thumbs img')
        return out
    def drag_quad(quad):
        pg.click('#sc-thumbs img[data-crop="0"]'); pg.wait_for_selector('#cr-ok'); pg.wait_for_timeout(400)
        box = pg.locator('#cr img').bounding_box()
        for k, (x, y) in enumerate(quad):
            c = pg.locator(f'.bc-corner[data-k="{k}"]').bounding_box()
            pg.mouse.move(c['x'] + c['width'] / 2, c['y'] + c['height'] / 2); pg.mouse.down()
            pg.mouse.move(box['x'] + x * box['width'], box['y'] + y * box['height'], steps=5); pg.mouse.up()
        pg.screenshot(path='shots/synth-crop-angled.png'); pg.click('#cr-ok')

    print('Sideways page')
    load('sideways'); before = acc(' '.join(read_all()), T['sideways'])
    pg.click('[data-rot="0"]'); pg.click('[data-rot="0"]'); pg.click('[data-rot="0"]')   # 270° = undo the 90° clockwise turn
    after = acc(' '.join(read_all()), T['sideways']); results['sideways'] = (before, after)
    check(after >= 0.95 and after > before, f'rotating fixes a sideways photo: {before:.0%} → {after:.0%} of words')

    print('Angled page (perspective)')
    load('angled')
    pg.click('#sc-thumbs img[data-crop="0"]'); pg.wait_for_selector('#cr-ok'); pg.click('#cr-all'); pg.click('#cr-ok')
    before = acc(' '.join(read_all()), T['angled'])
    drag_quad(T['angled_quad'])
    after = acc(' '.join(read_all()), T['angled']); results['angled'] = (before, after)
    check(after >= 0.95, f'perspective correction: {before:.0%} without → {after:.0%} with the corners set')

    print('Dim, low-contrast page with a shadow')
    load('dim'); before = acc(' '.join(read_all(boost=False)), T['dim'])
    pg.check('#sc-enh'); after = acc(' '.join(read_all(boost=True)), T['dim']); results['dim'] = (before, after)
    check(after >= 0.95, f'dim page with clarity boost: {before:.0%} without → {after:.0%} with')

    print('Two-page spread')
    load('spread'); whole = ' '.join(read_all())
    pg.click('[data-split="0"]'); pg.wait_for_timeout(300)
    check(pg.locator('#sc-thumbs img').count() == 2, 'split into two pages')
    left, right = read_all()
    l, r = acc(left, T['spread_left']), acc(right, T['spread_right']); results['spread'] = (l, r)
    check(l >= 0.95 and r >= 0.95, f'each half read on its own: left {l:.0%}, right {r:.0%}')
    check(acc(left, T['spread_right']) < 0.3, 'halves are not mixed up')

    print('Duplicate + order warnings in the batch')
    load('dim'); pg.set_input_files('#sc-files', 'synth/dim.jpg'); pg.wait_for_selector('[data-crop="1"]'); pg.fill('#sc-start', '43')
    check('appears twice' not in pg.inner_text('#sc-issues'), 'consecutive numbers: no order warning')
    pg.fill('[data-pn="1"]', '43'); pg.dispatch_event('[data-pn="1"]', 'change'); pg.fill('#sc-start', '43'); pg.wait_for_timeout(200)
    pg.click('#sc-read'); pg.wait_for_selector('[data-tx="1"]:not([disabled])', timeout=180000)
    check('Possible duplicates' in pg.inner_text('#rd-dups'), 'the same page photographed twice is flagged')
    check('confident' in pg.inner_text('#rd-c0') or 'sure' in pg.inner_text('#rd-c0'), 'confidence shown as the reader’s guess')
    b.close()
srv.terminate()
print('\nresults:', json.dumps({k: [round(x, 3) for x in v] for k, v in results.items()}))
print(f'{len(fails)} failures'); [print('  -', f) for f in fails]
