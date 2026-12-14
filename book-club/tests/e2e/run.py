import os, pathlib
HERE = pathlib.Path(__file__).resolve().parent
REPO = str(HERE.parents[2])
DEPS_DIR = os.environ.get('BC_DEPS', '/tmp/bcdeps/node_modules')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
os.chdir(HERE)

import sys, json, subprocess, time, re
from playwright.sync_api import sync_playwright
from mock import DB, install

srv = subprocess.Popen(['python3', '-m', 'http.server', '8765'], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
BASE = 'http://localhost:8765/book-club/'
errors = []
fails = []
def check(cond, msg):
    print(('  ok  ' if cond else '  FAIL ') + msg)
    if not cond: fails.append(msg)

def mk(pw, db, mobile=False, csp=False):
    b = pw.chromium.launch(executable_path=CHROME, args=['--use-fake-ui-for-media-stream'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1360, 'height': 900}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, bypass_csp=not csp)
    install(ctx, db)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    return b, pg

def signin(pg):
    pg.goto(BASE)
    pg.fill('input[name=u]', 'sethmitzel'); pg.fill('input[name=p]', 'secret123'); pg.click('#gate button[type=submit]')
    pg.wait_for_selector('.bc-hero', timeout=10000)

def overflow(pg):
    return pg.evaluate('document.documentElement.scrollWidth > window.innerWidth + 1')

with sync_playwright() as pw:
    # ---------- AI OFF ----------
    db = DB(ai_ready=False)
    br, pg = mk(pw, db)
    print('Sign in + home')
    signin(pg)
    check('Ready to learn something?' in pg.inner_text('main'), 'home greets')
    check(pg.locator('#plan').count() == 1, "today's plan area shown")
    pg.screenshot(path='shots/home-desktop.png', full_page=True)

    print('Book + starter pack')
    pg.click('.bc-bookcard')
    pg.wait_for_selector('#bk-starter')
    pg.screenshot(path='shots/book-desktop.png', full_page=True)
    pg.click('#bk-starter')
    pg.wait_for_function("location.hash.includes('tab=concepts')", timeout=15000)
    pg.wait_for_timeout(300)
    check(len(db.t['concepts']) == 15 and len(db.t['questions']) == 19, f"starter installed ({len(db.t['concepts'])} concepts, {len(db.t['questions'])} questions)")
    check(all(c['chapter_id'] or c['name'] in ('The “death of the West” thesis', 'Oswald Spengler and The Decline of the West', 'Paleoconservatism', 'How critics answered the book') for c in db.t['concepts']), 'starter concepts filed in chapters')
    check(pg.locator('#bk-tab .bc-item').count() >= 9, 'concepts tab lists concepts')
    pg.screenshot(path='shots/concepts.png', full_page=True)

    print('Concept page')
    pg.locator('#bk-tab .bc-item').first.click()
    pg.wait_for_selector('#cp-edit')
    check('Claude-written' in pg.inner_text('main') or 'Outside the book' in pg.inner_text('main'), 'source label shown')
    pg.screenshot(path='shots/concept.png', full_page=True)

    print('Daily session (AI off)')
    pg.goto(BASE + '#/study/session?min=10'); pg.wait_for_selector('#run')
    answered = intros = 0
    for step in range(30):
        pg.wait_for_timeout(150)
        if pg.locator('#run #ok').count():
            intros += 1; pg.click('#run #ok'); continue
        if pg.locator('.bc-prompt').count() and pg.locator('#check').count() and pg.locator('#check').is_enabled():
            if pg.locator('[data-ch]').count(): pg.locator('[data-ch]').first.click()
            elif pg.locator('#ans').count(): pg.fill('#ans', 'Below-replacement birth rates, immigration and a cultural revolution — together they replace people and culture.')
            pg.locator('[data-conf="2"]').click()
            pg.click('#check'); pg.wait_for_timeout(300)
            if pg.locator('#sg').count():
                for row in pg.locator('#fb .bc-mark').all(): row.locator('button[data-m=full]').click()
                pg.click('#sg'); pg.wait_for_timeout(300)
            if step == 3: pg.screenshot(path='shots/feedback.png', full_page=True)
            pg.click('#nx'); answered += 1; continue
        if 'Session complete' in pg.inner_text('main') or 'Teach it back' in pg.inner_text('main'):
            if pg.locator('#skip').count(): pg.click('#skip'); continue
            break
    check(intros >= 1 and answered >= 1, f'session ran: {intros} introductions, {answered} answers')
    check(len(db.t['reviews']) == answered and len(db.t['memory']) >= intros, f"reviews recorded ({len(db.t['reviews'])}), memory rows ({len(db.t['memory'])})")
    check(all(m['due_at'] for m in db.t['memory']), 'every scheduled concept has a due date')
    pg.screenshot(path='shots/session-done.png', full_page=True)

    print('Quiz + results')
    bid = db.t['books'][0]['id']
    pg.goto(BASE + f'#/quiz?book={bid}&n=5'); pg.wait_for_selector('.bc-prompt')
    for i in range(5):
        pg.wait_for_selector('#check:enabled')
        if pg.locator('[data-ch]').count(): pg.locator('[data-ch]').nth(1).click()
        elif pg.locator('#ans').count(): pg.fill('#ans', 'something partly right about it')
        pg.locator('[data-conf="3"]').click(); pg.click('#check'); pg.wait_for_timeout(250)
        if pg.locator('#sg').count():
            marks = pg.locator('#fb .bc-mark').all()
            for j, row in enumerate(marks): row.locator('button[data-m=%s]' % ('partial' if j % 2 else 'none')).click()
            pg.click('#sg'); pg.wait_for_timeout(250)
        pg.click('#nx')
    pg.wait_for_function("location.hash.includes('results')", timeout=8000)
    check('By concept' in pg.inner_text('main'), 'results page shown')
    att = db.t['quiz_attempts'][-1]
    check(att['finished_at'] and att['summary']['count'] == 5, f"attempt saved with 5 answers, score {att['score']}")
    check(len(db.t['quiz_responses']) == 5, 'responses saved')
    pg.screenshot(path='shots/results.png', full_page=True)
    if pg.locator('a[href*=retake]').count():
        pg.click('a[href*=retake]'); pg.wait_for_selector('.bc-prompt'); check(True, 'retake missed questions opens')

    print('Teach-back (AI off → self-check)')
    cid = db.t['concepts'][1]['id']
    pg.goto(BASE + f'#/teach?concept={cid}'); pg.wait_for_selector('#tb-text')
    pg.fill('#tb-text', 'Replacement fertility is about two point one children per woman, because some children do not survive and slightly more boys are born; below it a population shrinks without immigration.')
    pg.click('#tb-go'); pg.wait_for_selector('#sc-save')
    for row in pg.locator('#tb-out .bc-mark').all(): row.locator('button[data-m=full]').click()
    pg.fill('#sc-gap', 'the sex ratio part'); pg.click('#sc-save')
    pg.wait_for_selector('text=Next review of this concept', timeout=8000)
    tbr = [r for r in db.t['reviews'] if r['kind'] == 'teachback']
    check(len(db.t['teachbacks']) == 1 and db.t['teachbacks'][0]['score'] == 100 and len(tbr) == 1 and tbr[0]['detail'].get('teachback') == db.t['teachbacks'][0]['id'], 'self-checked teach-back saved atomically with its review')

    print('AI-only screens without AI')
    pg.goto(BASE + '#/learn'); pg.wait_for_selector('#lp')
    pg.fill('#lp textarea', 'I want to understand how the Federal Reserve works.'); pg.click('#lp button.big')
    pg.wait_for_selector('#lp-out .bc-note'); check('isn' in pg.inner_text('#lp-out'), 'Learn Anything explains AI is off (no fake result)')

    print('Scan a page (real OCR)')
    pg.goto(BASE + f'#/scan?book={bid}'); pg.wait_for_selector('#sc-files', state='attached')
    pg.set_input_files('#sc-files', str(HERE / 'page32.jpg'))
    pg.wait_for_selector('#sc-thumbs img')
    pg.fill('#sc-start', '32')
    pg.screenshot(path='shots/scan-thumbs.png', full_page=True)
    pg.click('#sc-thumbs img'); pg.wait_for_selector('#cr-ok'); pg.screenshot(path='shots/crop.png'); pg.click('#cr-ok')
    pg.click('#sc-read')
    pg.wait_for_function("document.querySelector('[data-tx=\"0\"]') && !document.querySelector('[data-tx=\"0\"]').disabled", timeout=120000)
    txt = pg.input_value('[data-tx="0"]')
    print('     OCR:', txt[:160].replace('\n', ' '))
    check('replacement rate' in txt.lower() and 'retiree' in txt.lower(), 'OCR read the page')
    pg.screenshot(path='shots/scan-text.png', full_page=True)
    pg.check('[data-ok="0"]')
    pg.click('#rd-save'); pg.wait_for_selector('.bc-sheet h2')
    p = db.t['pages'][0]
    ch2 = next(c for c in db.t['chapters'] if c['title'].startswith('“Where'))
    check(p['page_number'] == 32 and p['chapter_id'] == ch2['id'], 'page saved as p. 32 and filed in chapter 2 by page range')
    check(p['verified'] is True, 'page confirmed because the box was ticked')
    check(db.t['books'][0]['current_page'] == 32, 'reading place updated to p. 32')
    pg.screenshot(path='shots/scan-saved.png')
    pg.keyboard.press('Escape')

    for route in ['#/library', '#/library/map', '#/progress', '#/method', '#/settings', '#/study', '#/questions', '#/journal', '#/books/add']:
        pg.goto(BASE + route); pg.wait_for_timeout(700)
        name = route.strip('#/').replace('/', '-') or 'home'
        pg.screenshot(path=f'shots/{name}.png', full_page=True)
    pg.goto(BASE + '#/books/add'); pg.fill('#bk-search [name=q]', 'economics in one lesson'); pg.click('#bk-search button'); pg.wait_for_selector('[data-i]'); pg.click('[data-i]')
    pg.wait_for_selector('#bk-form'); pg.click('#bk-form button.bc-btn:not(.ghost)'); pg.wait_for_function("location.hash.startsWith('#/book/')")
    check(len(db.t['books']) == 2, 'added a second book from search')
    pg.goto(BASE + '#/journal'); pg.fill('#jn textarea', 'Today I learned what replacement fertility is.'); pg.click('#jn button'); pg.wait_for_timeout(300)
    check(any(n['kind'] == 'journal' for n in db.t['notes']), 'journal entry saved')
    br.close()

    # ---------- AI ON (mocked responses — checks the UI wiring and the anti-hallucination filter) ----------
    print('AI on: study materials, grading, teach-back, Learn Anything')
    db.ai_ready = True
    br, pg = mk(pw, db)
    signin(pg)
    pg.goto(BASE + f'#/book/{bid}/chapter/{ch2["id"]}'); pg.wait_for_selector('#ch-make:enabled')
    pg.click('#ch-make'); pg.wait_for_selector('[data-keep]', timeout=15000)
    pg.screenshot(path='shots/materials-review.png', full_page=True)
    pg.click('[data-keep]'); pg.wait_for_function("!document.querySelector('[data-keep]')", timeout=15000); pg.wait_for_timeout(400)
    mc = next(c for c in db.t['concepts'] if c['name'] == 'Mock Concept'); bad = next(c for c in db.t['concepts'] if c['name'] == 'Invented Ref')
    check(mc['page_ref'] == 'p. 32' and mc['source_kind'] == 'ai_from_pages', 'real page ref kept + labeled AI-from-pages')
    check(not bad['page_ref'], 'page ref that was never scanned was removed')
    chap = next(c for c in db.t['chapters'] if c['id'] == ch2['id'])
    check([t['page_ref'] for t in chap['takeaways']] == ['p. 32', ''], 'takeaway refs filtered too')
    hl = [n for n in db.t['notes'] if n['kind'] == 'highlight']
    check(len(hl) == 1 and hl[0]['source'] == 'book' and hl[0]['page_ref'] == 'p. 32', 'only the word-for-word quotation was saved (made-up one dropped)')
    check(any(n['kind'] == 'explanation' and n['body'].startswith('Additional context (outside the book') and n['concept_id'] == mc['id'] for n in db.t['notes']), 'outside context saved separately and labelled')
    check(mc['explanation'] == 'exp', 'concept explanation is the book-based one')
    check(any(q['concept_id'] == mc['id'] for q in db.t['questions']), 'questions made for new concepts')
    pg.screenshot(path='shots/chapter.png', full_page=True)

    pg.goto(BASE + f'#/study/session?only={mc["id"]}'); pg.wait_for_selector('#ans')
    pg.fill('#ans', 'It means the author argues X, with A and B.'); pg.locator('[data-conf="2"]').click(); pg.click('#check')
    pg.wait_for_selector('#nx', timeout=10000)
    check('graded by AI' in pg.inner_text('#fb') and 'What was missing' in pg.inner_text('#fb'), 'AI-graded feedback shows rubric result')
    pg.screenshot(path='shots/ai-feedback.png', full_page=True)

    pg.goto(BASE + f'#/teach?concept={cid}'); pg.wait_for_selector('#tb-text')
    pg.fill('#tb-text', 'It is the number of kids per woman needed to keep a population the same size, about two point one, because not all children survive and more boys are born.')
    pg.click('#tb-go'); pg.wait_for_selector('.bc-fb', timeout=10000)
    out = pg.inner_text('#tb-out')
    check('Solid' in out or 'solid' in out, 'teach-back shows a band, not a number')
    check('/100' not in out, 'no false-precision score shown')
    check('from the book' in out.lower() and 'outside the book' in out.lower(), 'clearer explanation splits book vs outside context')
    check(pg.locator('#tb-out .bc-cite.cite-ok').count() >= 1 and pg.locator('#tb-out .bc-cite.cite-warn').count() >= 1, 'cited page 32 verified, made-up p. 999 marked not verified')
    check(db.t['teachbacks'][-1]['score'] == 85 and db.t['reviews'][-1]['kind'] == 'teachback', 'teach-back saved with its review in one call')
    check('Next review' in out, 'suggested next review shown')
    pg.screenshot(path='shots/teachback.png', full_page=True)

    pg.goto(BASE + '#/tutor?book=' + bid); pg.wait_for_selector('#tu-form')
    pg.fill('#tu-form textarea', 'What does the author say about birth rates?'); pg.click('#tu-form button.bc-btn:not(.ghost)')
    pg.wait_for_function("document.querySelectorAll('.bc-msg').length >= 3", timeout=8000)
    pg.wait_for_timeout(800); check(len(db.t['conversations']) == 1, 'tutor conversation saved')
    pg.screenshot(path='shots/tutor.png', full_page=True)

    pg.goto(BASE + '#/learn'); pg.fill('#lp textarea', 'I want to understand how the Federal Reserve works.'); pg.click('#lp button.big')
    pg.wait_for_selector('#lp-save'); pg.click('#lp-save'); pg.wait_for_function("location.hash.startsWith('#/learn/')")
    check(len(db.t['pathways']) == 1 and len(db.t['modules']) == 2, 'pathway + modules saved')
    pg.locator('a[href*="/module/"]').first.click(); pg.wait_for_selector('#md-write'); pg.click('#md-write')
    pg.wait_for_selector('.bc-read h4', timeout=10000)
    check(any(c['module_id'] for c in db.t['concepts']), 'lesson concepts saved to the module')
    pg.screenshot(path='shots/lesson.png', full_page=True)
    pg.goto(BASE + '#/learn?research=Why%20did%20X'); pg.wait_for_selector('#rs-out h3', timeout=8000)
    rs = pg.inner_text('#rs-out')
    check('not-a-url' not in pg.content(), 'research drops invalid source links')
    check('found by search' in rs and 'not confirmed' in rs, 'sources marked found-by-search vs not confirmed')

    print('Apply it (application exercise)')
    pg.goto(BASE + f'#/apply?concept={cid}'); pg.wait_for_selector('#ap-text', timeout=8000)
    pg.fill('#ap-text', 'Fewer young families means fewer births, so the school and the tax base shrink unless people move in; but a new employer could change that.')
    pg.click('#ap-go'); pg.wait_for_selector('text=Next review of this concept', timeout=8000)
    check(db.t['reviews'][-1]['kind'] == 'apply', 'application exercise recorded separately (kind apply)')

    print('Saving fails, then retry with the same key')
    n0 = len(db.t['reviews']); db.fail_next.add('bc_record_answer')
    pg.goto(BASE + f'#/study/session?only={mc["id"]}'); pg.wait_for_selector('#ans')
    pg.fill('#ans', 'It means the author argues X, with A and B.'); pg.locator('[data-conf="2"]').click(); pg.click('#check')
    pg.wait_for_selector('text=wasn', timeout=10000)
    check(len(db.t['reviews']) == n0, 'nothing recorded when the save failed')
    pg.get_by_role('button', name='Try again').first.click(); pg.wait_for_selector('#nx', timeout=10000)
    check(len(db.t['reviews']) == n0 + 1, 'retry saved exactly one review')

    print('Connections: suggestion → accept')
    pg.goto(BASE + f'#/concept/{mc["id"]}'); pg.wait_for_selector('#cp-find'); pg.click('#cp-find'); pg.wait_for_timeout(1500)
    sug = [l for l in db.t['concept_links'] if l.get('status') == 'suggested']
    check(len(sug) >= 1 and sug[0].get('confidence') == 'medium', 'AI link saved as a suggestion with confidence')
    pg.goto(BASE + '#/library/map?view=list'); pg.wait_for_selector('[data-lk=accept]'); pg.click('[data-lk=accept]'); pg.wait_for_timeout(700)
    check(db.t['concept_links'][0]['status'] == 'accepted', 'accepted from the map list')
    pg.goto(BASE + '#/library/map'); pg.wait_for_timeout(900); pg.screenshot(path='shots/map-links.png', full_page=True)
    br.close()

    # ---------- phone ----------
    print('Phone layout')
    br, pg = mk(pw, db, mobile=True)
    signin(pg)
    for route, name in [('#/', 'm-home'), (f'#/apply?concept={cid}', 'm-apply'), ('#/library/map?view=list', 'm-map-list'), (f'#/book/{bid}', 'm-book'), (f'#/book/{bid}?tab=chapters', 'm-chapters'), ('#/study', 'm-study'), (f'#/study/session?only={cid}', 'm-question'), (f'#/teach?concept={cid}', 'm-teach'), (f'#/scan?book={bid}', 'm-scan'), ('#/library', 'm-library'), ('#/library/map', 'm-map'), ('#/progress', 'm-progress'), ('#/learn', 'm-learn'), ('#/settings', 'm-settings'), ('#/method', 'm-method')]:
        pg.goto(BASE + route); pg.wait_for_timeout(800)
        check(not overflow(pg), f'no sideways scroll: {route}')
        pg.screenshot(path=f'shots/{name}.png', full_page=name not in ('m-map',))
    pg.goto(BASE + '#/settings'); pg.locator('main [data-theme-toggle]').click(); pg.goto(BASE + '#/'); pg.wait_for_timeout(500)
    pg.screenshot(path='shots/m-home-dark.png', full_page=True)
    pg.goto(BASE + f'#/book/{bid}'); pg.wait_for_timeout(500); pg.screenshot(path='shots/m-book-dark.png', full_page=True)
    br.close()

    # ---------- Personal Library ----------
    print('Personal Library')
    br, pg = mk(pw, db)
    signin(pg)
    pg.goto(BASE + '#/owned'); pg.wait_for_selector('text=Start your catalogue')
    nb = len(db.t['books'])
    pg.goto(BASE + '#/owned/add'); pg.fill('#oa-search [name=q]', 'economics in one lesson'); pg.click('#oa-search button'); pg.wait_for_selector('[data-i]')
    already = pg.inner_text('#oa-results')
    pg.click('[data-i]'); pg.wait_for_selector('[data-details]', timeout=8000)
    eco = next(b for b in db.t['books'] if b['title'] == 'Economics in One Lesson')
    check(len(db.t['books']) == nb and eco['owned'] and eco['studying'], 'one tap on + marks a book already in My Books as owned (no form, no duplicate)')
    pg.click('[data-details]'); pg.wait_for_selector('#ow-d')
    pg.select_option('#ow-d [name=format]', 'paperback'); pg.fill('#ow-d [name=shelf]', 'Office, top shelf'); pg.click('#ow-d button.bc-btn:not(.ghost):not(.quiet)'); pg.wait_for_timeout(600)
    eco = next(b for b in db.t['books'] if b['title'] == 'Economics in One Lesson')
    check(eco['format'] == 'paperback' and eco['shelf'] == 'Office, top shelf', 'optional details added afterwards from Details')
    # brand-new book: one tap adds it as owned-only
    db_before = len(db.t['books'])
    pg.route('https://openlibrary.org/search.json*', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'docs': [{'title': 'Scale', 'author_name': ['Geoffrey West'], 'first_publish_year': 2017, 'isbn': ['9781594205583']}]}), headers={'access-control-allow-origin': '*'}))
    pg.fill('#oa-search [name=q]', 'scale geoffrey west'); pg.click('#oa-search button'); pg.wait_for_selector('[data-i]'); pg.click('[data-i]'); pg.wait_for_selector('[data-details]', timeout=8000)
    sc = next(b for b in db.t['books'] if b['title'] == 'Scale')
    check(len(db.t['books']) == db_before + 1 and sc['owned'] and sc['studying'] is False and sc['status'] == 'want', 'one tap on + adds a new book to the Personal Library only')
    pg.fill('#oa-search [name=q]', 'scale geoffrey west'); pg.click('#oa-search button'); pg.wait_for_selector('#oa-results [data-details]')
    check(pg.locator('#oa-results [data-i]').count() == 0 and 'Owned' in pg.inner_text('#oa-results'), 'a book you already own shows as in your library (no second +)')
    pg.unroute('https://openlibrary.org/search.json*')
    pg.click('#oa-manual'); pg.wait_for_selector('#oa-f [name=title]')
    pg.fill('#oa-f [name=title]', 'Capitalism and Freedom'); pg.fill('#oa-f [name=authors]', 'Milton Friedman'); pg.select_option('#oa-f [name=status]', 'finished')
    pg.click('#oa-f button.bc-btn:not(.ghost)'); pg.wait_for_timeout(600)
    cf = next(b for b in db.t['books'] if b['title'] == 'Capitalism and Freedom')
    check(cf['owned'] and cf['studying'] is False and cf['status'] == 'finished', 'owned-only book saved (not studying)')
    pg.goto(BASE + '#/books'); pg.wait_for_selector('.bc-bookcard')
    check('Capitalism and Freedom' not in pg.inner_text('main'), 'owned-only books stay out of My Books')
    pg.goto(BASE + '#/owned'); pg.wait_for_selector('[data-b]')
    check(pg.locator('[data-b]').count() == 3 and '3 books' in pg.inner_text('main'), 'Personal Library lists all owned books')
    pg.select_option('#ow-f [name=read]', 'finished'); pg.wait_for_function("location.hash.includes('read=finished')")
    pg.wait_for_selector('[data-b]'); check(pg.locator('[data-b]').count() == 1, 'filter by read status')
    pg.goto(BASE + '#/owned?q=friedman'); pg.wait_for_selector('[data-b]'); check(pg.locator('[data-b]').count() == 1, 'search by author')
    pg.screenshot(path='shots/owned.png', full_page=True)
    pg.click('[data-b]'); pg.wait_for_selector('#ow-study'); pg.screenshot(path='shots/owned-detail.png')
    pg.click('#ow-study'); pg.wait_for_function("location.hash.startsWith('#/book/')")
    cf = next(b for b in db.t['books'] if b['title'] == 'Capitalism and Freedom')
    check(cf['studying'] and cf['owned'], '“Study this book” moves it into My Books and keeps it owned')
    pg.goto(BASE + '#/owned'); pg.wait_for_selector('[data-b]'); pg.locator('[data-b]').first.click(); pg.wait_for_selector('#ow-rm'); pg.click('#ow-rm'); pg.wait_for_timeout(600)
    check(len([b for b in db.t['books'] if b['owned']]) == 2 and len(db.t['books']) == nb + 2, 'removing a studied book only un-marks it as owned (nothing deleted)')
    pg.goto(BASE + '#/owned'); pg.wait_for_selector('[data-b]'); pg.locator('[data-b]').first.click(); pg.wait_for_selector('#ow-d')
    pg.fill('#ow-d [name=shelf]', 'Living room'); pg.click('#ow-d button.bc-btn:not(.ghost):not(.quiet)'); pg.wait_for_timeout(500)
    check(any(b.get('shelf') == 'Living room' for b in db.t['books']), 'edit where a book is kept')
    br.close()
    br, pg = mk(pw, db, mobile=True); signin(pg)
    for route in ['#/owned', '#/owned/add', '#/books']:
        pg.goto(BASE + route); pg.wait_for_timeout(700); check(not overflow(pg), f'phone: no sideways scroll {route}')
    check(pg.locator('main a[href="#/owned"]').count() == 1, 'phone: Personal Library reachable from My Books')
    pg.goto(BASE + '#/owned'); pg.wait_for_timeout(600); pg.screenshot(path='shots/m-owned.png', full_page=True)
    br.close()

    # ---------- real Content-Security-Policy (no bypass): app, AI calls, cover fallback and OCR must all work ----------
    print('Under the real Content-Security-Policy')
    csp_err = []
    br, pg = mk(pw, db, csp=True)
    pg.on('console', lambda m: csp_err.append(m.text) if 'Content Security Policy' in m.text or 'Refused to' in m.text else None)
    signin(pg)
    pg.goto(BASE + '#/books'); pg.wait_for_selector('.bc-cover', timeout=8000); pg.wait_for_timeout(1500)
    widths = pg.eval_on_selector_all('.bc-cover-img', 'els => els.map(e => e.naturalWidth)')
    check(len(widths) == 1 and widths[0] > 20, f'a real cover image loads under the CSP ({widths})')
    check(pg.locator('.bc-cover-cloth').count() >= 2, 'book without a cover falls back to the drawn cover (no inline handlers)')
    loaded = pg.evaluate('''async () => { const t = u => new Promise(res => { const i = new Image(); i.onload = () => res(i.naturalWidth > 20); i.onerror = () => res(false); i.src = u; setTimeout(() => res(false), 5000); });
      return { archive: await t('https://archive.org/download/olcovers17/olcovers17-L.zip/178341-L.jpg'), node: await t('https://ia800500.us.archive.org/view_archive.php?file=1-L.jpg'), other: await t('https://not-allowed.example/x.png') }; }''')
    check(loaded['archive'] and loaded['node'], f'CSP allows the archive.org hosts Open Library redirects covers to ({loaded})')
    check(not loaded['other'], 'CSP still blocks images from other sites')
    csp_err = [e for e in csp_err if 'not-allowed.example' not in e]   # that block was the point of the check
    pg.goto(BASE + f'#/scan?book={bid}'); pg.wait_for_selector('#sc-files', state='attached')
    pg.set_input_files('#sc-files', str(HERE / 'page32.jpg')); pg.wait_for_selector('#sc-thumbs img'); pg.fill('#sc-start', '50')
    pg.click('#sc-read'); pg.wait_for_selector('[data-tx="0"]:not([disabled])', timeout=120000)
    check('replacement rate' in pg.input_value('[data-tx="0"]').lower(), 'OCR (worker + WebAssembly) runs under the CSP')
    check(not csp_err, f'no CSP violations ({len(csp_err)})' + ('' if not csp_err else ': ' + csp_err[0][:160]))
    br.close()

    # ---------- offline copy + account switching ----------
    print('Offline and account switching')
    br, pg = mk(pw, db)
    signin(pg)
    keys = pg.evaluate("Object.keys(localStorage)")
    check(any(k.startswith('bc-cache:v2:sethmitzel') for k in keys) and 'bc-cache' not in keys, 'versioned per-account offline copy')
    cache = pg.evaluate("localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('bc-cache:')))")
    check('private' not in cache and 'Replacement fertility is about two' not in cache and '"notes"' not in cache, 'offline copy holds no notes or teach-back transcripts')
    ctx = pg.context
    ctx.unroute('**/rest/v1/rpc/*'); ctx.route('**/rest/v1/rpc/*', lambda r: r.abort())
    n0 = len(db.t['reviews'])
    pg.reload(); pg.wait_for_selector('.bc-hero', timeout=10000); pg.wait_for_timeout(800)
    check(pg.evaluate("document.body.classList.contains('bc-offline')"), 'offline copy shown with a read-only banner')
    pg.goto(BASE + f'#/study/session?only={mc["id"]}'); pg.wait_for_selector('#ans')
    pg.fill('#ans', 'offline answer'); pg.locator('[data-conf="2"]').click(); pg.click('#check'); pg.wait_for_timeout(1200)
    check(len(db.t['reviews']) == n0 and 'offline' in pg.inner_text('main').lower(), 'answers are not silently lost or faked while offline')
    pg.screenshot(path='shots/offline.png', full_page=True)
    br.close()
    br, pg = mk(pw, db)
    signin(pg)
    pg.goto(BASE + '#/settings'); pg.wait_for_selector('#st-out'); pg.click('#st-out'); pg.wait_for_selector('#gate')
    check(not any(k.startswith('bc-cache') for k in pg.evaluate("Object.keys(localStorage)")), 'sign-out removes the offline copy')
    pg.fill('input[name=u]', 'someoneelse'); pg.fill('input[name=p]', 'secret123'); pg.click('#gate button[type=submit]'); pg.wait_for_selector('.bc-hero', timeout=10000)
    check(pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('bc-cache:')).every(k => k.endsWith(':sethmitzel') || k.endsWith(':someoneelse'))"), 'cache keyed per account')
    br.close()

srv.terminate()
real = [e for e in errors if 'Failed to load resource' not in e]
print('\nConsole errors:', len(real)); [print('  ', e[:300]) for e in real[:20]]
print(f'\n{len(fails)} failures'); [print('  -', f) for f in fails]
