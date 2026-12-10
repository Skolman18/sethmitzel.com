"""In-memory stand-in for the Supabase bc_* RPC functions + the book-club-ai edge function, for browser tests.
Mirrors the SQL semantics that matter for the UI: per-account rows, upsert by id (memory: concept_id), filters by containment."""
import os, pathlib
HERE = pathlib.Path(__file__).resolve().parent
REPO = str(HERE.parents[2])
DEPS_DIR = os.environ.get('BC_DEPS', '/tmp/bcdeps/node_modules')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
os.chdir(HERE)

import json, uuid, datetime, re, pathlib, subprocess, time

DEPS = pathlib.Path(DEPS_DIR)
now = lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()

class DB:
    def __init__(self, ai_ready=False):
        self.ai_ready = ai_ready
        self.t = {k: [] for k in ['books', 'chapters', 'pages', 'pathways', 'modules', 'concepts', 'memory', 'reviews', 'concept_links', 'notes', 'questions', 'quizzes', 'quiz_attempts', 'quiz_responses', 'teachbacks', 'conversations', 'activity']}
        self.prefs = {}
        self.calls = []
        self.fail_next = set()     # rpc names that fail once (network-style), to test retries
        self.keys = {}             # client_key → recorded result (idempotency)
        b = {'id': str(uuid.uuid4()), 'title': 'The Death of the West', 'subtitle': 'How Dying Populations and Immigrant Invasions Imperil Our Country and Civilization', 'authors': ['Patrick J. Buchanan'], 'isbn': '9780312285487', 'publisher': "Thomas Dunne Books / St. Martin's Press", 'pub_year': 2002, 'edition_note': 'First edition hardcover', 'total_pages': 268, 'current_page': None, 'current_chapter_id': None, 'cover_url': 'https://covers.openlibrary.org/b/isbn/9780312285487-L.jpg?default=false', 'subjects': ['Politics and government', 'History'], 'status': 'reading', 'owned': False, 'studying': True, 'started_on': '2026-12-10', 'finished_on': None, 'about': 'Buchanan argues that Western civilization is in decline.', 'central_argument': 'The author argues that by about 2050 the United States will no longer be a Western country.', 'questions_it_answers': ['Why does the author believe the West is dying?'], 'description': 'A 2001–2002 bestseller.', 'created_at': now(), 'updated_at': now()}
        self.t['books'].append(b)
        seed = json.loads(pathlib.Path(REPO + '/book-club/seed/death-of-the-west.json').read_text())
        for i, c in enumerate(seed['chapters']):
            self.t['chapters'].append({'id': str(uuid.uuid4()), 'book_id': b['id'], 'ord': i, 'label': c['label'], 'title': c['title'], 'start_page': c['start_page'], 'end_page': c['end_page'], 'part': None, 'summary': None, 'summary_source': None, 'takeaways': [], 'causes': [], 'deep_questions': [], 'created_at': now(), 'updated_at': now()})

    def rpc(self, fn, a):
        self.calls.append(fn)
        if fn in ('pp_login', 'pp_signup'):
            self.user = a['p_username'].lower(); return {'token': 'tok', 'username': self.user}
        if fn == 'pp_logout':
            return None
        if a.get('p_token') != 'tok':
            raise Exception('Signed out. Sign in again.')
        if fn in self.fail_next:
            self.fail_next.discard(fn); raise Exception('Network hiccup (simulated)')
        if fn == 'bc_record_answer':
            cid = a['p_concept']
            if not any(c['id'] == cid for c in self.t['concepts']): raise Exception('Not found: concept')
            if a.get('p_client_key') and a['p_client_key'] in self.keys: return {**self.keys[a['p_client_key']], 'duplicate': True}
            mem = next((m for m in self.t['memory'] if m['concept_id'] == cid), None)
            ms = int(time.time() * 1000)
            r = json.loads(subprocess.check_output(['node', str(HERE / 'preview.mjs'), json.dumps({'mem': mem, 'score': a['p_score'], 'confidence': a.get('p_confidence'), 'hinted': a.get('p_hinted'), 'kind': a['p_kind'], 'now': ms, 'tz': self.prefs.get('tz', 'UTC')})]))
            m = r['memory']; m['concept_id'] = cid
            if mem: mem.update(m); m = mem
            else: self.t['memory'].append(m)
            detail = dict(a.get('p_detail') or {}); ex = a.get('p_extra') or {}; tbid = None
            if ex.get('teachback'):
                tb = ex['teachback']; tbid = str(uuid.uuid4())
                self.t['teachbacks'].append({'id': tbid, 'concept_id': cid, 'mode': tb.get('mode', 'teach'), 'transcript': tb['transcript'], 'evaluation': tb.get('evaluation'), 'score': a['p_score'] * 100, 'created_at': now()})
                detail['teachback'] = tbid
            if ex.get('quiz_response'):
                q = ex['quiz_response']; self.t['quiz_responses'].append({**q, 'id': str(uuid.uuid4()), 'score': a['p_score']})
            rv = {'id': str(uuid.uuid4()), 'concept_id': cid, 'at': now(), 'score': a['p_score'], 'confidence': a.get('p_confidence'), 'hinted': a.get('p_hinted'), 'kind': a['p_kind'], 'detail': detail, 'rating': r['rating']}
            self.t['reviews'].append(rv)
            res = {'memory': dict(m), 'review': rv, 'rating': r['rating'], 'interval_days': r['interval'], 'retrievability': r['retrievability'], 'duplicate': False, 'teachback_id': tbid}
            if a.get('p_client_key'): self.keys[a['p_client_key']] = res
            return res
        if fn == 'bc_introduce':
            out = []
            for cid in a['p_ids']:
                if any(m['concept_id'] == cid for m in self.t['memory']): continue
                m = {'concept_id': cid, 'first_seen': now(), 'due_at': (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=10)).isoformat(), 'stability': 0, 'difficulty': 0, 'reps': 0, 'lapses': 0, 'streak': 0, 'last_review': None, 'explained_ok': False, 'applied_ok': False, 'scheduler': 'fsrs-6'}
                self.t['memory'].append(m); out.append(m)
            return out
        if fn == 'bc_start_quiz':
            qz = {'id': str(uuid.uuid4()), 'title': a['p_title'], 'kind': a['p_kind'], 'book_id': a.get('p_book'), 'question_ids': a.get('p_question_ids') or [], 'created_at': now()}
            at = {'id': str(uuid.uuid4()), 'quiz_id': qz['id'], 'started_at': now(), 'finished_at': None, 'score': None, 'summary': None}
            self.t['quizzes'].append(qz); self.t['quiz_attempts'].append(at)
            return {'quiz': qz, 'attempt': at}
        if fn == 'bc_snapshot':
            T = self.t
            return {'username': getattr(self, 'user', 'sethmitzel'), 'books': T['books'], 'chapters': sorted(T['chapters'], key=lambda c: c['ord']), 'concepts': T['concepts'], 'memory': T['memory'], 'links': T['concept_links'], 'pathways': T['pathways'], 'modules': T['modules'], 'notes': T['notes'], 'questions': T['questions'],
                    'pages': [{'id': p['id'], 'book_id': p['book_id'], 'chapter_id': p['chapter_id'], 'page_number': p['page_number'], 'verified': p['verified'], 'chars': len(p['body'])} for p in T['pages']],
                    'reviews': T['reviews'], 'teachbacks': T['teachbacks'], 'attempts': T['quiz_attempts'], 'activity': T['activity'], 'prefs': self.prefs}
        if fn == 'bc_list':
            f = a.get('p_filter') or {}
            return [r for r in self.t[a['p_table']] if all(r.get(k) == v for k, v in f.items())]
        if fn == 'bc_save':
            tb = a['p_table']; pk = 'concept_id' if tb == 'memory' else 'id'; out = []
            for row in a['p_rows']:
                row = {k: v for k, v in row.items() if not k.startswith('_') and k not in ('account_id', 'citation_status')}
                if tb in ('memory', 'reviews', 'teachbacks', 'quiz_responses') and getattr(self, 'strict', False): raise Exception('Answers are saved through bc_record_answer only.')
                if pk == 'id' and not row.get('id'): row['id'] = str(uuid.uuid4())
                for k, tt in {'book_id': 'books', 'chapter_id': 'chapters', 'concept_id': 'concepts', 'pathway_id': 'pathways', 'module_id': 'modules', 'quiz_id': 'quizzes', 'attempt_id': 'quiz_attempts', 'question_id': 'questions', 'a': 'concepts', 'b': 'concepts'}.items():
                    if row.get(k) and not any(x['id'] == row[k] for x in self.t[tt]): raise Exception('Not found: ' + k)
                ex = next((x for x in self.t[tb] if x.get(pk) == row[pk]), None)
                if tb == 'pages' and not ex and row.get('page_number') is not None and any(x['book_id'] == row['book_id'] and x['page_number'] == row['page_number'] for x in self.t['pages']):
                    raise Exception('duplicate key value violates unique constraint')
                if ex: ex.update(row); ex['updated_at'] = now(); out.append(dict(ex))
                else:
                    base = {'created_at': now(), 'updated_at': now()}
                    if tb == 'reviews': base = {'at': now()}
                    if tb == 'activity': base = {'at': now(), 'minutes': 0}
                    if tb == 'quiz_attempts': base = {'started_at': now(), 'finished_at': None, 'score': None, 'summary': None}
                    if tb == 'memory': base = {'first_seen': now(), 'stability': 0, 'difficulty': 5, 'reps': 0, 'lapses': 0, 'streak': 0, 'last_review': None, 'explained_ok': False, 'applied_ok': False, 'level': 2}
                    if tb == 'concepts': base.update({'in_review': True, 'tags': [], 'subjects': [], 'kind': 'concept', 'source_kind': 'me', 'chapter_id': None, 'book_id': None, 'pathway_id': None, 'module_id': None})
                    if tb == 'notes': base.update({'resolved': False, 'source': 'me', 'kind': 'note'})
                    if tb == 'questions': base.update({'rubric': [], 'difficulty': 2, 'created_by': 'ai'})
                    if tb == 'modules': base.update({'status': 'todo', 'sources': [], 'objectives': []})
                    if tb == 'pages': base.update({'verified': False})
                    if tb == 'books':
                        base.update({'owned': False, 'studying': True, 'format': None, 'shelf': None, 'owned_note': None, 'acquired_on': None, 'cover_url': None, 'authors': [], 'subjects': [], 'status': 'reading'})
                        if not (row.get('owned', base['owned']) or row.get('studying', base['studying'])): raise Exception('violates check constraint "books_somewhere"')
                    if tb == 'conversations': base.update({'messages': []})
                    n = {**base, **row}; self.t[tb].append(n); out.append(dict(n))
            return out
        if fn == 'bc_delete':
            tb = a['p_table']; pk = 'concept_id' if tb == 'memory' else 'id'; ids = set(a['p_ids'])
            before = len(self.t[tb]); self.t[tb] = [x for x in self.t[tb] if x[pk] not in ids]; return before - len(self.t[tb])
        if fn == 'bc_page_text':
            return sorted([{k: p[k] for k in ('id', 'page_number', 'chapter_id', 'body', 'verified')} for p in self.t['pages'] if p['book_id'] == a['p_book'] and (not a.get('p_chapter') or p['chapter_id'] == a['p_chapter'])], key=lambda p: p['page_number'] or 0)
        if fn == 'bc_save_prefs':
            self.prefs = a['p_data']; return None
        if fn == 'bc_export':
            return {k: v for k, v in self.t.items()}
        if fn == 'bc_delete_everything':
            if a['p_confirm'] != 'DELETE': raise Exception('Type DELETE to confirm.')
            for k in self.t: self.t[k] = []
            return None
        raise Exception('unknown rpc ' + fn)

    def ai(self, body):
        task = body.get('task'); self.calls.append('ai:' + task)
        if task == 'status': return 200, {'provider': 'anthropic' if self.ai_ready else 'none', 'ready': self.ai_ready, 'web': False}
        if not self.ai_ready: return 503, {'error': 'AI is not set up yet.', 'setup': True}
        i = body.get('input', {})
        if task == 'grade':
            n = len(i.get('rubric') or [])
            return 200, {'marks': ['full'] * max(0, n - 1) + ['partial'], 'correct': ['You named the main idea.'], 'missing': ['You left out one supporting point.'], 'misconceptions': [], 'feedback': 'Good — mostly there.', 'strong_answer': i.get('answer', ''), 'underlying_concept': 'x'}
        if task == 'teachback':
            pages = re.findall(r'\[p\. (\d+)\]', i.get('text', ''))
            return 200, {'bands': {'accuracy': 'solid', 'completeness': 'partly', 'clarity': 'strong', 'relationships': 'partly', 'examples': 'not yet', 'limitations': 'partly'}, 'overall_band': 'solid',
                         'understood': ['The basic definition'], 'missing': ['An example'], 'incorrect': [{'claim': 'It only applies to Europe', 'correction': 'The author applies it to the US too.'}],
                         'clearer_explanation': {'from_book': f"The author ties it to birth rates (p. {pages[0] if pages else 32}) and to immigration (p. 999).", 'additional_context': 'Demographers debate these projections.'},
                         'follow_up': 'What would change if birth rates rose to 2.5?', 'vague': False, 'jargon': [], 'encouragement': 'Clear and honest explanation.', 'revisit_pages': [f'p. {pages[0]}'] if pages else []}
        if task == 'apply':
            return 200, {'subject_type': 'politics', 'scenario': 'A small town is losing young families.', 'question': 'Using the idea, what would you expect over 20 years, and what could change it?', 'rubric': [{'point': 'Applies the idea', 'weight': 2}, {'point': 'Names a limit', 'weight': 1}], 'strong_answer': 'A strong answer...', 'hint': 'Think about birth rates.'}
        if task == 'materials':
            pages = re.findall(r'\[p\. (\d+)\]', i.get('text', ''))
            return 200, {'summary': {'main_argument': 'The author argues X.', 'supporting_ideas': ['A', 'B'], 'conclusions': ['C'], 'why_it_matters': 'D'}, 'takeaways': [{'text': 'Takeaway one', 'page_ref': f'p. {pages[0]}'}, {'text': 'Bad ref', 'page_ref': 'p. 999'}],
                         'concepts': [{'name': 'Mock Concept', 'kind': 'concept', 'definition': 'def', 'book_explanation': 'exp', 'outside_context': 'Some outside background.', 'why_matters': 'why', 'example': 'ex', 'page_ref': f'p. {pages[0]}'}, {'name': 'Invented Ref', 'kind': 'term', 'definition': 'd2', 'book_explanation': 'e2', 'page_ref': 'p. 777'}],
                         'quotes': ([{'text': ' '.join(i['text'].split('\n')[1].split()[:9]), 'page_ref': f'p. {pages[0]}', 'why': 'real'}] if pages else []) + [{'text': 'A sentence the author never wrote at all', 'page_ref': f'p. {pages[0] if pages else 1}', 'why': 'fake'}],
                         'causes': [], 'deep_questions': ['Is it true?'], 'connections': []}
        if task == 'questions':
            cs = i.get('concepts', [])
            return 200, {'questions': [{'concept': c['name'], 'type': 'short', 'prompt': f"What is {c['name']}?", 'answer': 'model', 'rubric': [{'point': 'p1', 'weight': 1}, {'point': 'p2', 'weight': 1}], 'hint': 'h', 'difficulty': 2, 'skill': 'recall'} for c in cs]}
        if task == 'tutor': return 200, {'reply': 'Good question. **What do you think** happens next?'}
        if task == 'pathway': return 200, {'title': 'How the Fed works', 'overview': 'Overview text', 'prerequisites': ['Basic money'], 'subjects': ['Economics'], 'modules': [{'title': 'What the Fed is', 'objectives': ['Explain what the Federal Reserve does'], 'why': 'Foundation'}, {'title': 'Monetary policy', 'objectives': ['Distinguish monetary from fiscal policy'], 'why': 'Core'}], 'resources': [{'title': 'The Fed Explained', 'kind': 'government', 'publisher': 'Federal Reserve', 'note': ''}], 'placement_questions': ['What is inflation?']}
        if task == 'lesson': return 200, {'lesson': '## Intro\nThe Fed is the central bank.\n- point', 'concepts': [{'name': 'Federal Reserve', 'kind': 'concept', 'definition': 'US central bank', 'explanation': 'e', 'why_matters': 'w', 'example': 'x'}], 'questions': [{'concept': 'Federal Reserve', 'type': 'tf', 'prompt': 'The Fed is the US central bank.', 'answer': 'true', 'difficulty': 1}], 'sources': []}
        if task == 'research': return 200, {'answer': 'Answer.', 'facts': ['f'], 'interpretations': [], 'uncertainty': 'some', 'sources': [{'title': 'Fake', 'url': 'not-a-url'}, {'title': 'Found by search', 'url': 'https://www.federalreserve.gov/aboutthefed.htm'}, {'title': 'Named but not found', 'url': 'https://example.org/made-up'}], '_cites': [{'title': 'Fed', 'url': 'https://www.federalreserve.gov/aboutthefed.htm'}]}
        if task == 'connect':
            ids = [c['id'] for c in i.get('fresh', [])] + [c['id'] for c in i.get('existing', [])]
            return 200, {'links': [{'a': ids[0], 'b': ids[1], 'relation': 'builds-on', 'why': 'The second idea extends the first one with a concrete mechanism.', 'confidence': 'medium'}] if len(ids) > 1 else []}
        return 200, {}


def install(context, db, root='http://localhost:8765'):
    def rpc(route):
        fn = route.request.url.split('/rpc/')[1]
        try:
            res = db.rpc(fn, json.loads(route.request.post_data or '{}'))
            route.fulfill(status=200, content_type='application/json', body=json.dumps(res), headers={'access-control-allow-origin': '*'})
        except Exception as e:
            route.fulfill(status=400, content_type='application/json', body=json.dumps({'message': str(e)}), headers={'access-control-allow-origin': '*'})
    def aifn(route):
        if route.request.method == 'OPTIONS':
            return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
        st, body = db.ai(json.loads(route.request.post_data or '{}'))
        route.fulfill(status=st, content_type='application/json', body=json.dumps(body), headers={'access-control-allow-origin': '*'})
    context.route('**/rest/v1/rpc/*', rpc)
    context.route('**/functions/v1/book-club-ai', aifn)
    # third-party CDNs → local copies (or empty)
    def cdn(route):
        u = route.request.url
        m = re.search(r'/npm/(@?[^@/]+(?:/[^@/]+)?)@?([^/]*)/(.*)$', u)
        if 'tesseract.js-core' in u: f = DEPS / 'tesseract.js-core' / u.split('/')[-1]
        elif '@tesseract.js-data/eng' in u: f = DEPS / '@tesseract.js-data/eng' / '/'.join(u.split('/eng/')[1].split('/'))
        elif 'tesseract.js' in u: f = DEPS / 'tesseract.js/dist' / u.split('/')[-1]
        elif '@zxing/library' in u: f = DEPS / '@zxing/library/umd/index.min.js'
        else: f = None
        if f and f.exists():
            ct = 'application/wasm' if f.suffix == '.wasm' else 'application/javascript' if f.suffix == '.js' else 'application/octet-stream'
            route.fulfill(status=200, body=f.read_bytes(), headers={'content-type': ct, 'access-control-allow-origin': '*'})
        else:
            route.fulfill(status=404, body='')
    context.route('https://cdn.jsdelivr.net/**', cdn)
    F = DEPS / '@fontsource'
    css = ''.join(f"@font-face{{font-family:'{fam}';font-weight:{w};src:url(https://fonts.gstatic.com/x/{p})}}" for fam, w, p in [
        ('Cormorant Garamond', 500, 'cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2'), ('Cormorant Garamond', 600, 'cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2'),
        ('Literata', 400, 'literata/files/literata-latin-400-normal.woff2'), ('Literata', 500, 'literata/files/literata-latin-500-normal.woff2')])
    css += "@font-face{font-family:'Instrument Sans';font-weight:400 700;src:url(https://fonts.gstatic.com/v/instrument-sans/files/instrument-sans-latin-wght-normal.woff2)}"
    context.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, body=css, headers={'content-type': 'text/css'}))
    def gf(r):
        u = r.request.url
        p = (DEPS / '@fontsource' / u.split('/x/')[1]) if '/x/' in u else (DEPS / '@fontsource-variable' / u.split('/v/')[1])
        r.fulfill(status=200, body=p.read_bytes(), headers={'content-type': 'font/woff2', 'access-control-allow-origin': '*'}) if p.exists() else r.fulfill(status=404, body='')
    context.route('https://fonts.gstatic.com/**', gf)
    # Real Open Library covers redirect to archive.org / ia*.us.archive.org. Playwright can't intercept the
    # redirected hops, so the mock serves the image directly from each host; run.py checks the CSP allows all of them.
    import io
    from PIL import Image
    buf = io.BytesIO(); Image.new('RGB', (180, 270), (120, 40, 40)).save(buf, 'PNG'); COVER = buf.getvalue()
    png = lambda r: r.fulfill(status=200, body=COVER, headers={'content-type': 'image/png'})
    context.route('https://covers.openlibrary.org/**', lambda r: png(r) if '9780312285487' in r.request.url else r.fulfill(status=404, body=''))
    for host in ('https://archive.org/**', 'https://ia800500.us.archive.org/**', 'https://not-allowed.example/**'): context.route(host, png)
    context.route('https://openlibrary.org/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'docs': [{'title': 'Economics in One Lesson', 'author_name': ['Henry Hazlitt'], 'first_publish_year': 1946, 'isbn': ['9780517548233'], 'publisher': ['Three Rivers'], 'number_of_pages_median': 218, 'subject': ['Economics']}]}), headers={'access-control-allow-origin': '*'}))
