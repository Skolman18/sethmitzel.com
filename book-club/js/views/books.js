// My Books: library list, adding books, each book's study notebook, chapters and concepts.
import { html, raw, icon, cover, toast, sheet, confirmBox, md, fmtDate, relDays, plural, esc, $ } from '../ui.js';
import { db, ai, searchBooks } from '../api.js';
import { S, studyBooks, save, remove, book as getBook, chapter as getChapter, concept as getConcept, chaptersOf, conceptsOf, questionsOf, reviewsOf, memoryOf, masteryOf, linksOf, learnerContext, chapterForPage } from '../store.js';
import { srcTag, levelBar, conceptItem, aiReady, withBusy, back, loading, pagesToSource, citeBadge, LEVEL_SHORT, LEVEL_COLORS } from './common.js';
import { keepRefIfScanned, scannedPages, verifiedPages, refStatus, verifyQuote } from '../sources.js';
import { go } from '../app.js';

// ---------------- list ----------------
export function list(main) {
  const groups = [['reading', 'Reading now'], ['paused', 'Paused'], ['want', 'Want to read'], ['finished', 'Finished']];
  main.innerHTML = String(html`
  <div class="bc-row between"><div><div class="bc-eyebrow">My Books</div><h1>Your reading library</h1></div>
    <div class="bc-row"><a class="bc-btn quiet" href="#/owned">${icon('shelf', 18)} Personal Library</a><a class="bc-btn ghost" href="#/scan">${icon('camera', 18)} Scan</a><a class="bc-btn" href="#/books/add">${icon('plus', 18)} Add a book</a></div></div>
  ${studyBooks().length ? groups.map(([k, label]) => {
    const bs = studyBooks().filter(b => b.status === k);
    return bs.length ? html`<section class="bc-section"><h2>${label}</h2><div class="bc-shelf" style="flex-wrap:wrap">${bs.map(b => {
      const cs = conceptsOf(b.id), pct = b.total_pages && b.current_page ? Math.min(100, Math.round(b.current_page / b.total_pages * 100)) : 0;
      return html`<a class="bc-bookcard" href="#/book/${b.id}">${cover(b)}<b>${b.title}</b><small>${(b.authors || []).join(', ')}</small><div class="bc-bar brass"><i style="width:${pct}%"></i></div><small>${plural(cs.length, 'concept')}${pct ? ` · ${pct}%` : ''}</small></a>`;
    })}</div></section>` : '';
  }) : html`<div class="bc-card bc-empty"><h3>Your shelves are empty</h3><p>Add the book you're reading now — by title, ISBN, or a photo of the barcode.</p><a class="bc-btn" href="#/books/add">Add a book</a></div>`}`);
}

// ---------------- add ----------------
export function add(main, _, q) {
  main.innerHTML = String(html`
  ${back('#/books', 'My Books')}
  <div class="bc-eyebrow" style="margin-top:12px">Add a book</div><h1>What are you reading?</h1>
  <div class="bc-split">
    <div class="bc-card">
      <form id="bk-search" class="bc-row" style="flex-wrap:nowrap">
        <input class="bc-input" name="q" placeholder="Title, author, or ISBN" value="${q.q || ''}" aria-label="Search for a book" autocomplete="off">
        <button class="bc-btn">${icon('search', 18)}</button>
      </form>
      <div class="bc-row" style="margin-top:10px">
        <label class="bc-btn ghost small">${icon('barcode', 16)} Scan barcode<input type="file" accept="image/*" capture="environment" id="bk-barcode" hidden></label>
        <button class="bc-btn quiet small" id="bk-manual">Enter it by hand</button>
      </div>
      <div id="bk-results" style="margin-top:14px"></div>
    </div>
    <div class="bc-card tint">
      <h3>Tips</h3>
      <p class="bc-small">The ISBN is the 10- or 13-digit number above the barcode on the back cover or on the copyright page. Searching by ISBN finds your exact edition.</p>
      <p class="bc-small">Book details come from Open Library. They aren't always right — you can fix anything after adding.</p>
    </div>
  </div>`);
  const results = $('#bk-results');
  const show = items => {
    results.innerHTML = items.length ? String(html`<ul class="bc-list">${items.map((b, i) => html`<li><button class="bc-item" data-i="${i}">${cover(b, 'sm')}<span class="grow"><b>${b.title}</b><small>${[(b.authors || []).join(', '), b.pub_year, b.publisher].filter(Boolean).join(' · ')}</small></span>${icon('plus')}</button></li>`)}</ul>`)
      : String(html`<p class="bc-muted">No matches. Try different words, or <a href="#" data-manual>enter it by hand</a>.</p>`);
    results.querySelectorAll('[data-i]').forEach(b => b.onclick = () => editBook(items[+b.dataset.i]));
    results.querySelector('[data-manual]')?.addEventListener('click', e => { e.preventDefault(); editBook({}); });
  };
  const run = async qq => {
    if (!qq.trim()) return;
    results.innerHTML = String(loading('Searching…'));
    try { show(await searchBooks(qq)); } catch (e) { results.innerHTML = String(html`<p class="bc-note bad">${e.message}</p>`); }
  };
  $('#bk-search').onsubmit = e => { e.preventDefault(); run(new FormData(e.target).get('q')); };
  $('#bk-manual').onclick = () => editBook({});
  $('#bk-barcode').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    results.innerHTML = String(loading('Reading the barcode…'));
    try {
      const { fileToCanvas, readBarcode } = await import('../scan.js');
      const code = await readBarcode(await fileToCanvas(f));
      if (!code) { results.innerHTML = String(html`<p class="bc-note">Couldn't read a barcode in that photo. Try again closer and in good light, or type the ISBN.</p>`); return; }
      $('#bk-search [name=q]').value = code; run(code);
    } catch (err) { results.innerHTML = String(html`<p class="bc-note bad">${err.message}</p>`); }
  };
  if (q.q) run(q.q);
}

// Add/edit dialog for book metadata.
export function editBook(b, { onSaved } = {}) {
  const isNew = !b.id;
  const s = sheet(html`
    <h2>${isNew ? 'Add this book' : 'Edit book details'}</h2>
    <form id="bk-form">
      <label class="bc-field"><span>Title</span><input name="title" required maxlength="300" value="${b.title || ''}"></label>
      <label class="bc-field"><span>Subtitle</span><input name="subtitle" value="${b.subtitle || ''}"></label>
      <label class="bc-field"><span>Author(s), comma-separated</span><input name="authors" value="${(b.authors || []).join(', ')}"></label>
      <div class="bc-grid two" style="gap:0 14px">
        <label class="bc-field"><span>ISBN</span><input name="isbn" inputmode="numeric" value="${b.isbn || ''}"></label>
        <label class="bc-field"><span>Year</span><input name="pub_year" type="number" min="0" max="2100" value="${b.pub_year || ''}"></label>
        <label class="bc-field"><span>Publisher</span><input name="publisher" value="${b.publisher || ''}"></label>
        <label class="bc-field"><span>Total pages</span><input name="total_pages" type="number" min="1" max="20000" value="${b.total_pages || ''}"></label>
      </div>
      <label class="bc-field"><span>Edition notes</span><input name="edition_note" value="${b.edition_note || ''}"></label>
      <label class="bc-field"><span>Subjects (comma-separated)</span><input name="subjects" value="${(b.subjects || []).join(', ')}" placeholder="History, Economics…"></label>
      <label class="bc-field"><span>Status</span><select name="status">${[['reading', 'Reading now'], ['want', 'Want to read'], ['paused', 'Paused'], ['finished', 'Finished']].map(([v, l]) => html`<option value="${v}" ${(b.status || 'reading') === v ? raw('selected') : ''}>${l}</option>`)}</select></label>
      <label class="bc-field"><span>Cover image link (optional)</span><input name="cover_url" type="url" value="${b.cover_url || ''}"></label>
      <label class="bc-row bc-small" style="gap:8px;margin:0 0 14px"><input type="checkbox" name="owned" style="width:20px;height:20px" ${b.owned ? raw('checked') : ''}> I own a copy (shows in my Personal Library)</label>
      <div class="bc-row end"><button type="button" class="bc-btn ghost" data-cancel>Cancel</button><button class="bc-btn">${isNew ? 'Add to my books' : 'Save'}</button></div>
    </form>`);
  s.el.querySelector('[data-cancel]').onclick = s.close;
  s.el.querySelector('#bk-form').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const list = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
    const row = {
      ...(b.id ? { id: b.id } : {}), title: f.title.trim(), subtitle: f.subtitle.trim() || null, authors: list(f.authors),
      isbn: f.isbn.replace(/[^0-9Xx]/g, '') || null, pub_year: +f.pub_year || null, publisher: f.publisher.trim() || null,
      total_pages: +f.total_pages || null, edition_note: f.edition_note.trim() || null, subjects: list(f.subjects),
      status: f.status, cover_url: f.cover_url.trim() || null, owned: !!f.owned,
      ...(isNew ? { started_on: f.status === 'reading' ? new Date().toISOString().slice(0, 10) : null } : {}),
    };
    if (row.status === 'finished' && !b.finished_on) row.finished_on = new Date().toISOString().slice(0, 10);
    try {
      const [saved] = await save('books', row);
      s.close(); toast(isNew ? 'Added to your library.' : 'Saved.');
      onSaved ? onSaved(saved) : go(`#/book/${saved.id}`);
    } catch (err) { toast(/duplicate|unique/i.test(err.message) ? 'That book is already in your library.' : err.message, 'error'); }
  };
}

// ---------------- starter pack ----------------
const STARTERS = { '9780312285487': 'death-of-the-west.json', '0312285485': 'death-of-the-west.json', '9780312302597': 'death-of-the-west.json' };
async function installStarter(b, btn) {
  await withBusy(btn, 'Adding…', async () => {
    const pack = await (await fetch(`seed/${STARTERS[b.isbn]}`)).json();
    let chs = chaptersOf(b.id);
    if (!chs.length) {
      chs = await save('chapters', pack.chapters.map((c, i) => ({ book_id: b.id, ord: i, label: c.label, title: c.title, start_page: c.start_page, end_page: c.end_page })));
      chs.sort((x, y) => x.ord - y.ord);
    }
    if (!b.about && !b.central_argument) await save('books', { id: b.id, about: pack.book.about, central_argument: pack.book.central_argument, questions_it_answers: pack.book.questions_it_answers, about_source: 'ai_general', subjects: b.subjects?.length ? b.subjects : pack.book.subjects });
    const chId = idx => idx == null ? null : chs[idx]?.id || null;
    const saved = await save('concepts', pack.concepts.map(c => ({ book_id: b.id, chapter_id: chId(c.chapter), kind: c.kind, name: c.name, definition: c.definition, explanation: c.explanation, why_matters: c.why_matters, example: c.example, source_kind: c.source_kind, source_note: c.source_note, subjects: (b.subjects || []).slice(0, 2), tags: ['starter'] })));
    const byKey = Object.fromEntries(pack.concepts.map((c, i) => [c.key, saved[i]]));
    await save('questions', pack.questions.map(qq => ({ concept_id: byKey[qq.concept].id, book_id: b.id, chapter_id: byKey[qq.concept].chapter_id, type: qq.type, prompt: qq.prompt, choices: qq.choices || null, answer: qq.answer, rubric: qq.rubric || [], hint: qq.hint || null, difficulty: qq.difficulty, skill: qq.skill || null, created_by: 'starter' })));
    toast(`Added ${saved.length} starter concepts and ${pack.questions.length} questions.`);
  });
}

// ---------------- book dashboard ----------------
async function bookView(main, [id], q) {
  const b = getBook(id);
  if (!b) { main.innerHTML = String(html`<div class="bc-empty"><h2>Book not found</h2><a class="bc-btn" href="#/books">My Books</a></div>`); return; }
  const tab = q.tab || 'overview';
  const chs = chaptersOf(id), cs = conceptsOf(id);
  const pages = S.pages.filter(p => p.book_id === id);
  const notes = S.notes.filter(n => n.book_id === id);
  const due = cs.filter(c => memoryOf(c.id) && Date.parse(memoryOf(c.id).due_at) <= Date.now());
  const struggling = cs.filter(c => { const r = reviewsOf(c.id); return (memoryOf(c.id)?.lapses || 0) >= 2 || (r.length && r[r.length - 1].score < 0.5); });
  const understood = cs.filter(c => memoryOf(c.id) && masteryOf(c).level >= 4);
  const pct = b.total_pages && b.current_page ? Math.min(100, Math.round(b.current_page / b.total_pages * 100)) : 0;
  const curCh = b.current_chapter_id ? getChapter(b.current_chapter_id) : chapterForPage(id, b.current_page);
  const upcoming = cs.map(c => memoryOf(c.id)).filter(m => m && Date.parse(m.due_at) > Date.now()).sort((a, c) => Date.parse(a.due_at) - Date.parse(c.due_at)).slice(0, 4);
  const starterAvailable = STARTERS[b.isbn] && !cs.some(c => (c.tags || []).includes('starter'));

  const tabs = [['overview', 'Overview'], ['chapters', 'Chapters'], ['concepts', `Concepts (${cs.filter(c => c.kind === 'concept').length})`], ['glossary', 'Glossary'], ['people', 'People & events'], ['notes', `Notes (${notes.length})`], ['pages', `Pages (${pages.length})`]];

  main.innerHTML = String(html`
  ${back('#/books', 'My Books')}
  <header class="bc-bookhead" style="margin-top:14px">
    ${cover(b, 'lg')}
    <div>
      <div class="bc-eyebrow">${(b.subjects || []).slice(0, 3).join(' · ') || 'Book'}</div>
      <h1>${b.title}</h1>
      ${b.subtitle ? html`<div class="bc-sub">${b.subtitle}</div>` : ''}
      <p class="bc-muted" style="margin:0 0 12px">${(b.authors || []).join(', ')}${b.pub_year ? ` · ${b.pub_year}` : ''}</p>
      <div style="max-width:420px"><div class="bc-row between bc-small"><span>${curCh ? html`Now in <b>${curCh.label ? curCh.label + ' — ' : ''}${curCh.title}</b>` : 'Reading progress'}</span><span>${b.current_page ? `p. ${b.current_page}${b.total_pages ? ` of ${b.total_pages}` : ''}` : ''}</span></div><div class="bc-bar brass" style="margin-top:6px"><i style="width:${pct}%"></i></div></div>
      <div class="bc-row" style="margin-top:14px">
        <a class="bc-btn" href="#/scan?book=${id}">${icon('camera', 18)} Scan pages</a>
        <button class="bc-btn ghost" id="bk-progress">Update progress</button>
        <button class="bc-btn quiet" id="bk-edit">${icon('edit', 16)} Edit</button>
      </div>
    </div>
  </header>
  <nav class="bc-tabbar">${tabs.map(([k, l]) => html`<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`)}</nav>
  <div id="bk-tab"></div>`);

  main.querySelectorAll('[data-tab]').forEach(t => t.onclick = () => go(`#/book/${id}?tab=${t.dataset.tab}`));
  $('#bk-edit').onclick = () => editBook(b, { onSaved: () => go(`#/book/${id}?tab=${tab}`) });
  $('#bk-progress').onclick = () => progressSheet(b, () => go(`#/book/${id}?tab=${tab}`));
  const el = $('#bk-tab');

  if (tab === 'overview') {
    el.innerHTML = String(html`
    <div class="bc-split">
      <div class="bc-stack">
        ${starterAvailable ? html`<div class="bc-card" style="border:1px solid var(--brass)"><div class="bc-eyebrow">Starter pack available</div><h3>Start studying before you scan a page</h3>
          <p class="bc-small">15 key concepts and background ideas for this book, with 19 questions to test yourself. They're written from general knowledge of the book — clearly labeled, and no page numbers or quotes are claimed. Scanning your own pages later adds material grounded in your copy.</p>
          <button class="bc-btn brass" id="bk-starter">Add the starter pack</button></div>` : ''}
        <div class="bc-card"><div class="bc-eyebrow">What this book is about</div>
          ${b.about ? html`<div class="bc-read"><p>${b.about}</p></div>` : html`<p class="bc-muted">Not filled in yet. Scan a few pages, then make study materials — or write it yourself.</p>`}
          ${b.central_argument ? html`<h3 style="margin-top:14px">The author's central argument</h3><div class="bc-read"><p>${b.central_argument}</p></div>` : ''}
          ${(b.questions_it_answers || []).length ? html`<h3>Questions this book helps answer</h3><ul class="bc-read">${b.questions_it_answers.map(x => html`<li>${x}</li>`)}</ul>` : ''}
          ${b.description ? html`<p class="bc-small bc-muted">${b.description}</p>` : ''}
          ${b.edition_note ? html`<p class="bc-small bc-muted">Edition: ${b.edition_note}</p>` : ''}
          <p class="bc-small">${srcTag(b.about_source || 'ai_general')} <span class="bc-muted">Overview text is a summary, not a quotation.</span> <button class="bc-btn quiet small" id="bk-about">${icon('edit', 14)} Edit</button></p>
        </div>
        ${chs.length ? html`<div class="bc-card"><h3>Chapters</h3><ul class="bc-list">${chs.slice(0, 14).map(c => chapterRow(b, c))}</ul></div>` : ''}
      </div>
      <div class="bc-stack">
        <div class="bc-card"><div class="bc-eyebrow">Your learning</div>
          <div class="bc-stats" style="margin-bottom:14px">
            <div class="bc-stat"><b>${cs.length}</b><span>encountered</span></div>
            <div class="bc-stat"><b>${understood.length}</b><span>understood</span></div>
            <div class="bc-stat"><b>${due.length}</b><span>need review</span></div>
            <div class="bc-stat"><b>${struggling.length}</b><span>struggling</span></div>
          </div>
          ${cs.length ? levelBar(cs) : ''}
          <div class="bc-row" style="margin-top:16px">
            <a class="bc-btn" href="#/quiz?book=${id}&n=5">Quick 5-question quiz</a>
            <a class="bc-btn ghost" href="#/study?book=${id}">More quizzes</a>
          </div>
        </div>
        <div class="bc-card">
          <h3>Coming up</h3>
          ${upcoming.length ? html`<ul class="bc-list">${upcoming.map(m => html`<li><a class="bc-item" href="#/concept/${m.concept_id}"><span class="grow"><b>${getConcept(m.concept_id)?.name}</b></span><small class="bc-muted">${relDays(m.due_at)}</small></a></li>`)}</ul>` : html`<p class="bc-muted bc-small">Reviews show up here once you start studying this book.</p>`}
          ${struggling.length ? html`<h3 style="margin-top:16px">Struggling with</h3><ul class="bc-list">${struggling.slice(0, 5).map(c => conceptItem(c))}</ul>` : ''}
        </div>
        <div class="bc-card tint"><h3>Go deeper</h3>
          <div class="bc-stack">
            <a class="bc-btn ghost block" href="#/teach?book=${id}">${icon('mic', 18)} Teach it back</a>
            <a class="bc-btn ghost block" href="#/tutor?book=${id}">${icon('chat', 18)} Ask the tutor about this book</a>
            <a class="bc-btn ghost block" href="#/tutor?book=${id}&mode=debate">Debate the author's argument</a>
            ${studyBooks().length > 1 ? html`<button class="bc-btn ghost block" id="bk-compare">Compare with another author</button>` : ''}
          </div>
        </div>
      </div>
    </div>`);
    $('#bk-starter')?.addEventListener('click', async e => { await installStarter(b, e.currentTarget); go(`#/book/${id}?tab=concepts`); });
    $('#bk-about').onclick = () => aboutSheet(b, () => go(`#/book/${id}`));
    $('#bk-compare')?.addEventListener('click', () => compareSheet(b));
  }

  if (tab === 'chapters') {
    el.innerHTML = String(html`<div class="bc-card">
      <div class="bc-row between"><h3>Chapters</h3><button class="bc-btn small ghost" id="ch-add">${icon('plus', 16)} Add chapter</button></div>
      ${chs.length ? html`<ul class="bc-list">${chs.map(c => chapterRow(b, c))}</ul>` : html`<p class="bc-muted">Add chapters so scanned pages and concepts land in the right place. Page ranges let Book Club file new scans automatically.</p>`}
    </div>`);
    $('#ch-add').onclick = () => chapterSheet(b, {}, () => go(`#/book/${id}?tab=chapters`));
  }

  if (tab === 'concepts' || tab === 'glossary' || tab === 'people') {
    const kinds = tab === 'concepts' ? ['concept'] : tab === 'glossary' ? ['term'] : ['person', 'event', 'date', 'place'];
    const list = cs.filter(c => kinds.includes(c.kind));
    el.innerHTML = String(html`<div class="bc-card">
      <div class="bc-row between"><h3>${tab === 'concepts' ? 'Key concepts' : tab === 'glossary' ? 'Glossary' : 'People, dates and events'}</h3>
        <button class="bc-btn small ghost" id="c-add">${icon('plus', 16)} Add</button></div>
      ${tab === 'glossary' && list.length ? html`<p class="bc-small bc-muted">Mark terms you understand; the rest stay in your review.</p>` : ''}
      ${list.length ? html`<ul class="bc-list">${list.map(c => tab === 'glossary' ? glossaryRow(c) : conceptItem(c))}</ul>`
        : html`<p class="bc-muted">Nothing here yet. Scan pages and make study materials, add the starter pack, or add one yourself.</p>`}
    </div>`);
    $('#c-add').onclick = () => conceptSheet({ book_id: id, kind: kinds[0] }, saved => go(`#/concept/${saved.id}`));
    el.querySelectorAll('[data-understood]').forEach(btn => btn.onclick = async () => {
      const c = getConcept(btn.dataset.understood);
      const tags = new Set(c.tags || []); const on = !tags.has('understood');
      on ? tags.add('understood') : tags.delete('understood');
      await save('concepts', { id: c.id, tags: [...tags] });
      go(`#/book/${id}?tab=glossary`);
    });
  }

  if (tab === 'notes') renderNotes(el, { book_id: id }, () => go(`#/book/${id}?tab=notes`));

  if (tab === 'pages') {
    el.innerHTML = String(html`<div class="bc-card">
      <div class="bc-row between"><h3>Scanned pages</h3><a class="bc-btn small" href="#/scan?book=${id}">${icon('camera', 16)} Scan more</a></div>
      <p class="bc-small bc-muted">Only text is stored — the photos stay on your device. A page is <b>confirmed</b> once you've checked its text against the book; only confirmed pages are used for study materials, and page citations and quotations are verified against them.</p>
      <div id="pg-list">${loading('Loading pages…')}</div></div>`);
    const full = await db.pageText(id);
    const unconf = full.filter(p => !p.verified).length;
    $('#pg-list').innerHTML = full.length ? String(html`${unconf ? html`<p class="bc-note bc-small">${unconf} page${unconf > 1 ? 's are' : ' is'} not confirmed yet.</p>` : ''}${full.map(p => html`<details class="bc-concept" style="margin-top:10px"><summary><b>Page ${p.page_number ?? '?'}</b> <span class="bc-muted bc-small">${p.chapter_id ? (getChapter(p.chapter_id)?.label || getChapter(p.chapter_id)?.title || '') + ' · ' : ''}${p.body.length} characters · </span>${p.verified ? html`<span class="bc-cite cite-ok">confirmed</span>` : html`<span class="bc-cite cite-warn">not confirmed</span>`}</summary>
      <label class="bc-sr" for="pg-t-${p.id}">Text of page ${p.page_number ?? ''}</label>
      <textarea class="bc-input" id="pg-t-${p.id}" data-pg-text="${p.id}" style="margin-top:10px;min-height:220px">${p.body}</textarea>
      <div class="bc-row between" style="margin-top:8px"><label class="bc-row bc-small" style="gap:8px"><input type="checkbox" data-pg-ok="${p.id}" ${p.verified ? raw('checked') : ''} style="width:20px;height:20px"> I've checked this text against the book</label>
        <span class="bc-row"><button class="bc-btn small" data-pg-save="${p.id}">Save</button>${p.page_number != null ? html`<a class="bc-btn quiet small" href="#/scan?book=${id}&page=${p.page_number}">Rescan</a>` : ''}<button class="bc-btn quiet small" data-pg-del="${p.id}">${icon('trash', 14)} Delete</button></span></div></details>`)}`)
      : String(html`<p class="bc-muted">No pages scanned yet.</p>`);
    el.querySelectorAll('[data-pg-save]').forEach(x => x.onclick = async () => {
      const pid = x.dataset.pgSave, body = el.querySelector(`[data-pg-text="${pid}"]`).value.trim(), ok = el.querySelector(`[data-pg-ok="${pid}"]`).checked;
      if (!body) return toast('A page needs some text. Delete it instead if it was a mistake.', 'error');
      try {
        const [r] = await save('pages', { id: pid, body: body.slice(0, 60000), verified: ok });
        if (r) { r.chars = (r.body || '').length; delete r.body; }
        toast(ok ? 'Saved and confirmed. Citations to this page now check against it.' : 'Saved (not confirmed).');
        go(`#/book/${id}?tab=pages`);
      } catch (e) { toast(e.message, 'error'); }
    });
    el.querySelectorAll('[data-pg-del]').forEach(x => x.onclick = async () => {
      if (!await confirmBox('Delete this page’s text? Concepts made from it stay, but citations to it will show as not verified.')) return;
      await remove('pages', x.dataset.pgDel); go(`#/book/${id}?tab=pages`);
    });
  }
}

function chapterRow(b, c) {
  const n = S.concepts.filter(x => x.chapter_id === c.id).length;
  const pg = S.pages.filter(p => p.chapter_id === c.id).length;
  return html`<li><a class="bc-item bc-chapter" href="#/book/${b.id}/chapter/${c.id}"><span class="num">${c.label || ''}</span><span class="grow"><b>${c.title}</b><small>${[c.start_page ? `pp. ${c.start_page}${c.end_page ? '–' + c.end_page : ''}` : '', n ? plural(n, 'concept') : '', pg ? plural(pg, 'page') + ' scanned' : '', c.summary ? 'summary ready' : ''].filter(Boolean).join(' · ')}</small></span>${b.current_chapter_id === c.id ? html`<span class="bc-tag">reading</span>` : ''}</a></li>`;
}

function glossaryRow(c) {
  const ok = (c.tags || []).includes('understood');
  return html`<li><div class="bc-item" style="cursor:default"><span class="grow"><a href="#/concept/${c.id}"><b>${c.name}</b></a><small>${c.definition || ''}</small></span>
    <button class="bc-btn small ${ok ? '' : 'ghost'}" data-understood="${c.id}">${ok ? html`${icon('check', 14)} Understood` : 'Needs work'}</button></div></li>`;
}

function progressSheet(b, done) {
  const chs = chaptersOf(b.id);
  const s = sheet(html`<h2>Reading progress</h2><form id="pr">
    <div class="bc-grid two" style="gap:0 14px">
      <label class="bc-field"><span>Current page</span><input name="p" type="number" min="0" max="20000" value="${b.current_page || ''}"></label>
      <label class="bc-field"><span>Total pages</span><input name="t" type="number" min="1" max="20000" value="${b.total_pages || ''}"></label>
    </div>
    ${chs.length ? html`<label class="bc-field"><span>Current chapter</span><select name="c"><option value="">— match the page —</option>${chs.map(c => html`<option value="${c.id}" ${b.current_chapter_id === c.id ? raw('selected') : ''}>${c.label ? c.label + ' — ' : ''}${c.title}</option>`)}</select></label>` : ''}
    <div class="bc-grid two" style="gap:0 14px">
      <label class="bc-field"><span>Started</span><input name="s" type="date" value="${b.started_on || ''}"></label>
      <label class="bc-field"><span>Finished</span><input name="f" type="date" value="${b.finished_on || ''}"></label>
    </div>
    <div class="bc-row end"><button class="bc-btn">Save</button></div></form>`);
  s.el.querySelector('#pr').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const page = +f.p || null;
    const ch = f.c || chapterForPage(b.id, page)?.id || null;
    await save('books', { id: b.id, current_page: page, total_pages: +f.t || null, current_chapter_id: ch, started_on: f.s || null, finished_on: f.f || null, status: f.f ? 'finished' : b.status === 'finished' ? 'reading' : b.status });
    s.close(); toast('Progress saved.'); done();
  };
}

function aboutSheet(b, done) {
  const s = sheet(html`<h2>About this book</h2><form id="ab">
    <label class="bc-field"><span>What this book is about</span><textarea name="about">${b.about || ''}</textarea></label>
    <label class="bc-field"><span>The author's central argument</span><textarea name="central_argument">${b.central_argument || ''}</textarea></label>
    <label class="bc-field"><span>Questions this book helps answer (one per line)</span><textarea name="q">${(b.questions_it_answers || []).join('\n')}</textarea></label>
    <div class="bc-row end"><button class="bc-btn">Save</button></div></form>`, { wide: true });
  s.el.querySelector('#ab').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    await save('books', { id: b.id, about: f.about.trim() || null, central_argument: f.central_argument.trim() || null, questions_it_answers: f.q.split('\n').map(x => x.trim()).filter(Boolean), about_source: 'me' });
    s.close(); done();
  };
}

export function chapterSheet(b, c, done) {
  const s = sheet(html`<h2>${c.id ? 'Edit chapter' : 'Add a chapter'}</h2><form id="chf">
    <div class="bc-grid two" style="gap:0 14px">
      <label class="bc-field"><span>Label</span><input name="label" placeholder="Ch. 3" value="${c.label || ''}"></label>
      <label class="bc-field"><span>Part (optional)</span><input name="part" value="${c.part || ''}"></label>
    </div>
    <label class="bc-field"><span>Title</span><input name="title" required value="${c.title || ''}"></label>
    <div class="bc-grid two" style="gap:0 14px">
      <label class="bc-field"><span>First page</span><input name="start_page" type="number" min="0" value="${c.start_page || ''}"></label>
      <label class="bc-field"><span>Last page</span><input name="end_page" type="number" min="0" value="${c.end_page || ''}"></label>
    </div>
    <div class="bc-row between">${c.id ? html`<button type="button" class="bc-btn quiet" data-del>${icon('trash', 16)} Delete</button>` : html`<span></span>`}<button class="bc-btn">Save</button></div></form>`);
  s.el.querySelector('#chf').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    const ord = c.id ? c.ord : chaptersOf(b.id).length;
    await save('chapters', { ...(c.id ? { id: c.id } : {}), book_id: b.id, ord, label: f.label.trim() || null, part: f.part.trim() || null, title: f.title.trim(), start_page: +f.start_page || null, end_page: +f.end_page || null });
    s.close(); done();
  };
  s.el.querySelector('[data-del]')?.addEventListener('click', async () => {
    if (!await confirmBox('Delete this chapter? Concepts and pages in it are kept but no longer filed under it.')) return;
    await remove('chapters', c.id); s.close(); done();
  });
}

// ---------------- chapter ----------------
export async function chapter_(main, [bid, cid]) { return chapterView(main, bid, cid); }
export { chapter_ as chapter };

async function chapterView(main, bid, cid) {
  const b = getBook(bid), c = getChapter(cid);
  if (!b || !c) { main.innerHTML = '<div class="bc-empty"><h2>Chapter not found</h2></div>'; return; }
  const cs = S.concepts.filter(x => x.chapter_id === cid);
  const notes = S.notes.filter(n => n.chapter_id === cid);
  const pageCount = S.pages.filter(p => p.chapter_id === cid).length;
  const tk = c.takeaways || [], causes = c.causes || [], dq = c.deep_questions || [];
  const sum = c.summary ? safeJSON(c.summary) : null;
  const vp = verifiedPages(S.pages.filter(p => p.book_id === bid));
  const refTag = r => r ? citeBadge(refStatus(r, vp), String(r).replace(/^pp?\.\s*/, '')) : '';

  main.innerHTML = String(html`
  ${back(`#/book/${bid}?tab=chapters`, b.title)}
  <div class="bc-eyebrow" style="margin-top:14px">${c.label || 'Chapter'}${c.start_page ? ` · pp. ${c.start_page}${c.end_page ? '–' + c.end_page : ''}` : ''}</div>
  <h1>${c.title}</h1>
  <div class="bc-row" style="margin-bottom:22px">
    <a class="bc-btn" href="#/scan?book=${bid}&chapter=${cid}">${icon('camera', 18)} Scan pages</a>
    <button class="bc-btn brass" id="ch-make" ${pageCount ? '' : raw('disabled title="Scan some pages first"')}>${icon('bulb', 18)} ${c.summary ? 'Remake' : 'Make'} study materials</button>
    <a class="bc-btn ghost" href="#/quiz?chapter=${cid}&n=5">Quiz this chapter</a>
    <a class="bc-btn ghost" href="#/teach?chapter=${cid}">${icon('mic', 18)} Teach it back</a>
    <button class="bc-btn quiet" id="ch-edit">${icon('edit', 16)} Edit</button>
  </div>
  <div id="ch-ai"></div>
  <div class="bc-split">
    <div class="bc-stack">
      <div class="bc-card"><div class="bc-row between"><div class="bc-eyebrow">Chapter summary</div>${c.summary_source ? srcTag(c.summary_source) : ''}</div>
        ${sum ? html`<div class="bc-read">
          <h4>Main argument</h4><p>${sum.main_argument}</p>
          ${(sum.supporting_ideas || []).length ? html`<h4>Supporting ideas</h4><ul>${sum.supporting_ideas.map(x => html`<li>${x}</li>`)}</ul>` : ''}
          ${(sum.conclusions || []).length ? html`<h4>Key conclusions</h4><ul>${sum.conclusions.map(x => html`<li>${x}</li>`)}</ul>` : ''}
          ${sum.why_it_matters ? html`<h4>Why it matters</h4><p>${sum.why_it_matters}</p>` : ''}</div>
          <p class="bc-small bc-muted">A summary written from your scanned pages. It paraphrases — nothing here is a quotation.</p>`
        : html`<p class="bc-muted">${pageCount ? 'Make study materials to get a summary, takeaways, key concepts and questions from your scanned pages.' : 'Scan this chapter’s pages first. Then Book Club can summarize it, pull out the key concepts and quiz you.'}</p>`}
      </div>
      ${tk.length ? html`<div class="bc-card"><div class="bc-eyebrow">Main takeaways</div><ol class="bc-read">${tk.map(t => html`<li>${t.text} ${refTag(t.page_ref)}</li>`)}</ol></div>` : ''}
      ${causes.length ? html`<div class="bc-card"><div class="bc-eyebrow">Cause and effect</div>${causes.map(x => html`<div class="bc-concept" style="margin-top:10px"><h3>${x.what}</h3><dl class="bc-kv">
        ${x.why ? html`<dt>Why</dt><dd>${x.why}</dd>` : ''}${x.caused_by ? html`<dt>Caused by</dt><dd>${x.caused_by}</dd>` : ''}${x.result ? html`<dt>Result</dt><dd>${x.result}</dd>` : ''}${x.counterfactual ? html`<dt>What if</dt><dd>${x.counterfactual}</dd>` : ''}</dl>${refTag(x.page_ref)}</div>`)}</div>` : ''}
      ${dq.length ? html`<div class="bc-card tint"><div class="bc-eyebrow">Questions worth thinking about</div><ul class="bc-read">${dq.map(x => html`<li>${x}</li>`)}</ul><a class="bc-btn small ghost" href="#/tutor?book=${bid}&chapter=${cid}&mode=socratic">Think one through with the tutor</a></div>` : ''}
    </div>
    <div class="bc-stack">
      <div class="bc-card"><div class="bc-row between"><h3>Concepts here</h3><button class="bc-btn small ghost" id="ch-cadd">${icon('plus', 14)} Add</button></div>
        ${cs.length ? html`${levelBar(cs)}<ul class="bc-list" style="margin-top:10px">${cs.map(x => conceptItem(x))}</ul>` : html`<p class="bc-muted bc-small">None yet.</p>`}</div>
      <div class="bc-card" id="ch-notes"></div>
    </div>
  </div>`);
  $('#ch-edit').onclick = () => chapterSheet(b, c, () => go(`#/book/${bid}/chapter/${cid}`));
  $('#ch-cadd').onclick = () => conceptSheet({ book_id: bid, chapter_id: cid }, s => go(`#/concept/${s.id}`));
  renderNotes($('#ch-notes'), { book_id: bid, chapter_id: cid }, () => go(`#/book/${bid}/chapter/${cid}`), { compact: true });
  $('#ch-make').onclick = e => makeMaterials(b, c, e.currentTarget, $('#ch-ai'));
}

const safeJSON = s => { try { return typeof s === 'string' ? JSON.parse(s) : s; } catch { return { main_argument: s }; } };

// AI study materials from confirmed pages → review screen → save what you keep.
// Only pages the learner confirmed are sent; every page number and quotation that comes back is checked
// against those pages (here and again by the database) before anything is saved.
async function makeMaterials(b, c, btn, box) {
  if (!await aiReady(box)) return;
  const all = await db.pageText(b.id, c.id);
  const pages = all.filter(p => p.verified);
  if (!pages.length) { toast(all.length ? 'Confirm at least one scanned page first (Pages tab → check the text → Confirm).' : 'Scan some pages of this chapter first.', 'error'); return; }
  const scanned = scannedPages(pages);
  const okRef = r => keepRefIfScanned(r, scanned);
  const existing = S.concepts.map(x => x.name).slice(0, 300);
  const out = await withBusy(btn, 'Reading your pages…', () => ai('materials', { book: `${b.title} by ${(b.authors || []).join(', ')}`, chapter: `${c.label || ''} ${c.title}`, existing, text: pagesToSource(pages) }));
  const concepts = (out.concepts || []).map(x => ({ ...x, page_ref: okRef(x.page_ref) }));
  const quotes = (out.quotes || []).filter(q => verifyQuote(q.text, q.page_ref, pages));
  const dropped = (out.quotes || []).length - quotes.length;
  const pageList = [...scanned].sort((x, y) => x - y).join(', ');
  box.innerHTML = String(html`<div class="bc-card" style="border:1px solid var(--brass);margin-bottom:22px">
    <div class="bc-eyebrow">Review before saving</div><h2>Here's what Book Club found</h2>
    <p class="bc-small bc-muted">AI-written from your confirmed pages ${pageList}. Uncheck anything that looks wrong — you can edit everything later. Page numbers that don't match a confirmed page were removed${dropped ? `, and ${dropped} quotation${dropped > 1 ? 's' : ''} that didn't match the page text word for word ${dropped > 1 ? 'were' : 'was'} dropped` : ''}.</p>
    <h3>Concepts</h3>
    <ul class="bc-list">${concepts.map((x, i) => html`<li><label class="bc-item"><input type="checkbox" checked data-k="${i}" style="width:20px;height:20px"><span class="grow"><b>${x.name}</b> <span class="bc-tag">${x.kind}</span><small>${x.definition}</small>${x.outside_context ? html`<small><span class="bc-cite cite-out">outside the book</span> ${x.outside_context}</small>` : ''}</span>${x.page_ref ? citeBadge('verified', x.page_ref) : citeBadge('none')}</label></li>`)}</ul>
    ${quotes.length ? html`<h3>Quotations (checked word for word)</h3><ul class="bc-list">${quotes.map((q, i) => html`<li><label class="bc-item"><input type="checkbox" checked data-q="${i}" style="width:20px;height:20px"><span class="grow"><b>“${q.text}”</b><small>${q.why}</small></span>${citeBadge('verified', q.page_ref)}</label></li>`)}</ul>` : ''}
    <div class="bc-row end"><button class="bc-btn ghost" data-skip>Discard</button><button class="bc-btn" data-keep>Save and make questions</button></div></div>`);
  box.querySelector('[data-skip]').onclick = () => { box.innerHTML = ''; };
  box.querySelector('[data-keep]').onclick = async e => {
    const keepBtn = e.currentTarget;
    const keep = concepts.filter((_, i) => box.querySelector(`[data-k="${i}"]`).checked);
    const keepQ = quotes.filter((_, i) => box.querySelector(`[data-q="${i}"]`)?.checked);
    await withBusy(keepBtn, 'Saving…', async () => {
      await save('chapters', { id: c.id, summary: JSON.stringify(out.summary || {}), summary_source: 'ai_from_pages',
        takeaways: (out.takeaways || []).map(t => ({ ...t, page_ref: okRef(t.page_ref) })), causes: (out.causes || []).map(t => ({ ...t, page_ref: okRef(t.page_ref) })), deep_questions: out.deep_questions || [] });
      const saved = keep.length ? await save('concepts', keep.map(x => ({ book_id: b.id, chapter_id: c.id, kind: ['concept', 'term', 'person', 'event', 'date', 'place'].includes(x.kind) ? x.kind : 'concept', name: String(x.name).slice(0, 200),
        definition: x.definition, explanation: x.book_explanation || x.explanation, why_matters: x.why_matters, example: x.example, page_ref: x.page_ref || null, source_kind: 'ai_from_pages',
        source_note: `AI-written from your confirmed pages ${pageList}.`, subjects: (b.subjects || []).slice(0, 2) }))) : [];
      // outside knowledge stays clearly separate: a note on the concept, labelled
      const extra = saved.map((sv, i) => keep[i].outside_context ? { book_id: b.id, chapter_id: c.id, concept_id: sv.id, kind: 'explanation', source: 'ai', body: `Additional context (outside the book, AI-written): ${keep[i].outside_context}` } : null).filter(Boolean);
      const hl = keepQ.map(q => ({ book_id: b.id, chapter_id: c.id, kind: 'highlight', source: 'book', body: q.text, page_ref: q.page_ref }));
      if (extra.length || hl.length) await save('notes', [...extra, ...hl]);
      if (saved.length) {
        keepBtn.innerHTML = '<span class="bc-spin"></span> Writing questions…';
        await makeQuestions(saved, pagesToSource(pages), b.id, c.id, { scanned });
        await suggestLinks(saved);
      }
      toast(`Saved ${saved.length} concepts${hl.length ? ` and ${hl.length} quotation${hl.length > 1 ? 's' : ''}` : ''}.`);
      go(`#/book/${b.id}/chapter/${c.id}`);
    });
  };
}

export async function makeQuestions(concepts, text, bookId, chapterId, { count, difficulty = 'mixed', scanned = new Set() } = {}) {
  const r = await ai('questions', { concepts: concepts.map(c => ({ name: c.name, definition: c.definition, explanation: c.explanation, page_ref: c.page_ref })), text, count: count || Math.min(25, concepts.length * 2), difficulty, learner: learnerContext(bookId) });
  const byName = Object.fromEntries(concepts.map(c => [c.name.toLowerCase(), c]));
  const types = ['free', 'short', 'mc', 'tf', 'blank', 'scenario', 'explain', 'why'];
  const rows = (r.questions || []).filter(q => q.prompt && types.includes(q.type)).map(q => {
    const c = byName[String(q.concept || '').toLowerCase()] || concepts[0];
    return { concept_id: c.id, book_id: bookId || c.book_id || null, chapter_id: chapterId || c.chapter_id || null, pathway_id: c.pathway_id || null, type: q.type, prompt: q.prompt, choices: q.type === 'mc' ? q.choices : null, answer: q.answer, rubric: q.rubric || [], hint: q.hint || null, difficulty: Math.min(4, Math.max(1, +q.difficulty || 2)), skill: q.skill || null, source_ref: keepRefIfScanned(q.page_ref, scanned) || null, created_by: 'ai' };
  }).filter(q => q.type !== 'mc' || (Array.isArray(q.choices) && q.choices.includes(q.answer)));
  return rows.length ? save('questions', rows) : [];
}

// Suggest cross-book links. They are saved as *suggestions* (dashed on the map, not used by the tutor) until you accept them.
export async function suggestLinks(fresh) {
  const others = S.concepts.filter(c => !fresh.some(f => f.id === c.id)).slice(-250);
  if (!others.length) return [];
  try {
    const r = await ai('connect', { fresh: fresh.map(c => ({ id: c.id, name: c.name, definition: c.definition, book: getBook(c.book_id)?.title })), existing: others.map(c => ({ id: c.id, name: c.name, definition: (c.definition || '').slice(0, 160), book: getBook(c.book_id)?.title || 'Learn Anything' })) });
    const ids = new Set(S.concepts.map(c => c.id));
    const rows = (r.links || []).filter(l => ids.has(l.a) && ids.has(l.b) && l.a !== l.b && l.why && !S.links.some(x => (x.a === l.a && x.b === l.b) || (x.a === l.b && x.b === l.a)))
      .map(l => ({ a: l.a, b: l.b, relation: l.relation || 'related', why: l.why, confidence: ['low', 'medium', 'high'].includes(l.confidence) ? l.confidence : 'low', status: 'suggested', created_by: 'ai' }));
    return rows.length ? await save('concept_links', rows) : [];
  } catch { return []; }
}

// ---------------- concept ----------------
export function concept_(main, [id]) {
  const c = getConcept(id);
  if (!c) { main.innerHTML = '<div class="bc-empty"><h2>Concept not found</h2></div>'; return; }
  const b = c.book_id ? getBook(c.book_id) : null, ch = c.chapter_id ? getChapter(c.chapter_id) : null;
  const pw = c.pathway_id ? S.pathways.find(p => p.id === c.pathway_id) : null;
  const mem = memoryOf(id), ms = masteryOf(c);
  const hist = reviewsOf(id).slice().reverse();
  const tbs = S.teachbacks.filter(t => t.concept_id === id).slice().reverse();
  const links = linksOf(id);
  const qs = questionsOf(id);
  const notes = S.notes.filter(n => n.concept_id === id);
  const firstSeen = mem?.first_seen || c.created_at;
  const daysKnown = Math.round((Date.now() - Date.parse(firstSeen)) / 86400000);

  main.innerHTML = String(html`
  ${back(ch ? `#/book/${b.id}/chapter/${ch.id}` : b ? `#/book/${b.id}?tab=concepts` : pw ? `#/learn/${pw.id}` : '#/library', ch ? ch.title : b ? b.title : pw ? pw.title : 'Library')}
  <div class="bc-eyebrow" style="margin-top:14px">${c.kind}${b ? ` · ${b.title}` : ''}${ch ? ` · ${ch.label || ch.title}` : ''}${c.page_ref ? ` · ${c.page_ref}` : ''}</div>
  <h1>${c.name}</h1>
  <div class="bc-row" style="margin-bottom:20px">${srcTag(c.source_kind)} ${c.page_ref || c.citation_status === 'outside' ? citeBadge(c.citation_status || 'unverified', c.page_ref ? String(c.page_ref).replace(/^pp?\.\s*/, '') : '') : ''} <span class="bc-tag lvl">${ms.label}</span>${(c.subjects || []).map(s => html`<span class="bc-tag">${s}</span>`)}</div>
  <div class="bc-split">
    <div class="bc-stack">
      <div class="bc-card">
        ${c.definition ? html`<p class="bc-read" style="font-size:1.15rem">${c.definition}</p>` : ''}
        <dl class="bc-kv">
          ${c.explanation ? html`<dt>In plain English</dt><dd>${c.explanation}</dd>` : ''}
          ${c.why_matters ? html`<dt>Why it matters</dt><dd>${c.why_matters}</dd>` : ''}
          ${c.example ? html`<dt>Example</dt><dd>${c.example}</dd>` : ''}
          ${c.page_ref ? html`<dt>Source</dt><dd>${b?.title}, ${c.page_ref}</dd>` : ''}
        </dl>
        ${c.source_note ? html`<p class="bc-small bc-muted" style="margin-top:12px">${c.source_note}</p>` : ''}
        <div class="bc-row" style="margin-top:12px"><button class="bc-btn quiet small" id="cp-edit">${icon('edit', 14)} Edit</button><button class="bc-btn quiet small" id="cp-del">${icon('trash', 14)} Delete</button>
          <label class="bc-row bc-small" style="margin-left:auto;gap:6px"><input type="checkbox" id="cp-rev" ${c.in_review ? raw('checked') : ''}> In my review schedule</label></div>
      </div>
      <div class="bc-card"><div class="bc-row between"><h3>Connections</h3><button class="bc-btn small ghost" id="cp-link">${icon('plus', 14)} Link</button></div>
        ${links.filter(l => l.status !== 'rejected').length ? html`<ul class="bc-list">${links.filter(l => l.status !== 'rejected').map(l => linkRow(l, id, c))}</ul>`
          : html`<p class="bc-muted bc-small">No connections yet. Links are only made with a stated reason, so the map never shows a relationship that isn't real.</p>`}
        <button class="bc-btn small quiet" id="cp-find">Find connections with AI</button>
      </div>
      <div class="bc-card" id="cp-notes"></div>
    </div>
    <div class="bc-stack">
      <div class="bc-card"><div class="bc-eyebrow">Your understanding</div>
        <h3>${ms.label}</h3>
        <div class="bc-levels" style="margin:8px 0 12px">${[2, 3, 4, 5, 6, 7].map(i => html`<i class="l${i}" style="width:16.66%;opacity:${i <= ms.level ? 1 : .18}"></i>`)}</div>
        <ul class="bc-ml bc-small">${ms.reasons.map(r => html`<li>${r}</li>`)}</ul>
        ${mem ? html`<p class="bc-small bc-muted" style="margin-top:10px">Last reviewed ${mem.last_review ? fmtDate(mem.last_review) : 'never'} · next review ${relDays(mem.due_at)} · memory strength ${(+mem.stability).toFixed(1)} days</p>` : html`<p class="bc-small bc-muted">Not in your study rotation yet — it will be introduced in a daily session.</p>`}
        ${hist.length >= 2 && daysKnown >= 7 && hist[0].score >= .75 && !hist[0].hinted ? html`<div class="bc-moment">You first met this ${daysKnown} days ago. Last time, you got it without a hint.</div>` : ''}
        <div class="bc-row" style="margin-top:14px"><a class="bc-btn" href="#/study/session?only=${id}">Quiz me</a><a class="bc-btn ghost" href="#/teach?concept=${id}">${icon('mic', 16)} Teach it back</a><a class="bc-btn ghost" href="#/apply?concept=${id}">Apply it</a><a class="bc-btn ghost" href="#/tutor?concept=${id}">${icon('chat', 16)} Ask</a></div>
      </div>
      <div class="bc-card"><h3>History</h3>
        ${hist.length ? html`<ul class="bc-list">${hist.slice(0, 12).map(r => html`<li><div class="bc-item" style="cursor:default"><span class="bc-dot" style="background:${raw(r.score >= .75 ? '#3d6450' : r.score >= .5 ? '#c9b27f' : '#9a3b30')}"></span><span class="grow"><b>${r.kind === 'teachback' ? 'Teach-back' : r.kind === 'apply' ? 'Applied it' : 'Recall'} · ${r.score >= .8 ? 'correct' : r.score >= .5 ? 'partly' : 'missed'}</b><small>${fmtDate(r.at)}${r.confidence ? ` · felt ${['', 'unsure', 'fairly sure', 'sure'][r.confidence]}` : ''}${r.hinted ? ' · used a hint' : ''}</small></span></div></li>`)}</ul>` : html`<p class="bc-muted bc-small">No attempts yet.</p>`}
        ${tbs.length ? html`<h3 style="margin-top:14px">Teach-back attempts</h3><ul class="bc-list">${tbs.map(t => html`<li><a class="bc-item" href="#/teach?concept=${id}&view=${t.id}"><span class="grow"><b>${t.evaluation?.overall_band || (t.evaluation?.self ? 'Self-checked' : t.score != null ? Math.round(t.score) + '/100 (older scoring)' : '')}</b><small>${fmtDate(t.created_at)} · ${(t.transcript || '').slice(0, 80)}…</small></span></a></li>`)}</ul>` : ''}
      </div>
      <div class="bc-card"><h3>Questions (${qs.length})</h3><p class="bc-small bc-muted">Answers stay hidden until you try.</p>
        <ul class="bc-ml bc-small">${qs.slice(0, 8).map(qq => html`<li>${qq.prompt} <span class="bc-tag">${qq.type}</span></li>`)}</ul>
        <div class="bc-row"><button class="bc-btn small ghost" id="cp-moreq">More questions (AI)</button><button class="bc-btn small quiet" id="cp-addq">Write my own</button></div></div>
    </div>
  </div>`);

  $('#cp-edit').onclick = () => conceptSheet(c, () => go(`#/concept/${id}`));
  $('#cp-del').onclick = async () => { if (await confirmBox(`Delete “${c.name}”, its questions and its review history?`)) { await remove('concepts', id); S.questions = S.questions.filter(q => q.concept_id !== id); S.memory = S.memory.filter(m => m.concept_id !== id); go(b ? `#/book/${b.id}?tab=concepts` : '#/library'); } };
  $('#cp-rev').onchange = async e => { await save('concepts', { id, in_review: e.target.checked }); toast(e.target.checked ? 'Back in your reviews.' : 'Removed from reviews.'); };
  $('#cp-link').onclick = () => linkSheet(c);
  main.querySelectorAll('[data-link-act]').forEach(btn => btn.onclick = async () => {
    const l = S.links.find(x => x.id === btn.dataset.id), act = btn.dataset.linkAct;
    if (act === 'edit') return linkSheet(c, l);
    try { await save('concept_links', { id: l.id, status: act === 'accept' ? 'accepted' : 'rejected', reviewed_at: new Date().toISOString(), _expect_updated_at: l.updated_at }); toast(act === 'accept' ? 'Connection accepted.' : 'Connection rejected — it won\u2019t be suggested again.'); go(`#/concept/${id}`); }
    catch (e) { toast(e.message, 'error'); }
  });
  $('#cp-find').onclick = async e => { const btn = e.currentTarget; if (!await aiReady()) return toast('AI is not set up yet — see Settings.', 'error'); const r = await withBusy(btn, 'Looking…', () => suggestLinks([c])); toast(r.length ? `Found ${r.length} real connection${r.length > 1 ? 's' : ''}.` : 'No solid connections yet — that’s fine.'); go(`#/concept/${id}`); };
  $('#cp-moreq').onclick = async e => { const btn = e.currentTarget; if (!await aiReady()) return toast('AI is not set up yet — see Settings.', 'error'); await withBusy(btn, 'Writing…', () => makeQuestions([c], '', c.book_id, c.chapter_id, { count: 4, difficulty: ms.level >= 4 ? 'hard' : 'mixed' })); go(`#/concept/${id}`); };
  $('#cp-addq').onclick = () => questionSheet(c, () => go(`#/concept/${id}`));
  renderNotes($('#cp-notes'), { book_id: c.book_id, chapter_id: c.chapter_id, concept_id: id }, () => go(`#/concept/${id}`), { compact: true });
}
export { concept_ as concept };

export function conceptSheet(c, done) {
  const s = sheet(html`<h2>${c.id ? 'Edit concept' : 'Add a concept'}</h2><form id="cf">
    <div class="bc-grid two" style="gap:0 14px">
      <label class="bc-field"><span>Name</span><input name="name" required maxlength="200" value="${c.name || ''}"></label>
      <label class="bc-field"><span>Type</span><select name="kind">${['concept', 'term', 'person', 'event', 'date', 'place'].map(k => html`<option ${(c.kind || 'concept') === k ? raw('selected') : ''}>${k}</option>`)}</select></label>
    </div>
    <label class="bc-field"><span>Definition</span><textarea name="definition" style="min-height:70px">${c.definition || ''}</textarea></label>
    <label class="bc-field"><span>Explanation in plain English</span><textarea name="explanation" style="min-height:90px">${c.explanation || ''}</textarea></label>
    <label class="bc-field"><span>Why it matters</span><textarea name="why_matters" style="min-height:60px">${c.why_matters || ''}</textarea></label>
    <label class="bc-field"><span>Example</span><textarea name="example" style="min-height:60px">${c.example || ''}</textarea></label>
    <div class="bc-grid two" style="gap:0 14px">
      <label class="bc-field"><span>Page(s)</span><input name="page_ref" placeholder="p. 34" value="${c.page_ref || ''}"></label>
      <label class="bc-field"><span>Subjects</span><input name="subjects" value="${(c.subjects || []).join(', ')}"></label>
    </div>
    <div class="bc-row end"><button class="bc-btn">Save</button></div></form>`, { wide: true });
  s.el.querySelector('#cf').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    const row = { ...(c.id ? { id: c.id } : { book_id: c.book_id || null, chapter_id: c.chapter_id || null, pathway_id: c.pathway_id || null, source_kind: 'me' }),
      name: f.name.trim(), kind: f.kind, definition: f.definition.trim() || null, explanation: f.explanation.trim() || null, why_matters: f.why_matters.trim() || null, example: f.example.trim() || null, page_ref: f.page_ref.trim() || null, subjects: f.subjects.split(',').map(x => x.trim()).filter(Boolean) };
    if (c.id && c.source_kind !== 'me' && ['definition', 'explanation'].some(k => (c[k] || '') !== (row[k] || ''))) row.source_note = (c.source_note || '') + ' Edited by you.';
    const [saved] = await save('concepts', row);
    s.close(); toast('Saved.'); done(saved);
  };
}

function questionSheet(c, done) {
  const s = sheet(html`<h2>Write a question</h2><form id="qf">
    <label class="bc-field"><span>Question</span><textarea name="prompt" required style="min-height:70px"></textarea></label>
    <label class="bc-field"><span>Type</span><select name="type"><option value="short">Short answer</option><option value="explain">Explain in your own words</option><option value="why">Why…?</option><option value="tf">True / false</option><option value="blank">Fill in the blank (use ____)</option></select></label>
    <label class="bc-field"><span>Answer (or what a strong answer includes)</span><textarea name="answer" required style="min-height:70px"></textarea></label>
    <label class="bc-field"><span>Rubric — one point per line (for written answers)</span><textarea name="rubric" style="min-height:70px" placeholder="Mentions…&#10;Explains why…"></textarea></label>
    <div class="bc-row end"><button class="bc-btn">Save</button></div></form>`);
  s.el.querySelector('#qf').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    await save('questions', { concept_id: c.id, book_id: c.book_id, chapter_id: c.chapter_id, pathway_id: c.pathway_id, type: f.type, prompt: f.prompt.trim(), answer: f.answer.trim(), rubric: f.rubric.split('\n').map(x => x.trim()).filter(Boolean).map(p => ({ point: p, weight: 1 })), created_by: 'me' });
    s.close(); done();
  };
}

export const RELATIONS = [['related', 'Related'], ['builds-on', 'Builds on'], ['contrasts', 'Contrasts with'], ['agrees', 'Agrees with'], ['disagrees', 'Disagrees with'], ['causes', 'Causes / leads to'], ['influences', 'Influences'], ['example-of', 'Is an example of'], ['context-for', 'Gives context for'], ['same-idea', 'Same idea, different words'], ['same-term-different-meaning', 'Same word, different meaning']];
const relLabel = r => (RELATIONS.find(x => x[0] === r) || [r, r])[1];

function linkRow(l, id, c) {
  const o = getConcept(l.a === id ? l.b : l.a);
  if (!o) return '';
  const st = l.status || 'accepted';
  const srcs = (l.sources || []).filter(x => x && x.url);
  return html`<li><div class="bc-item" style="cursor:default;align-items:flex-start"><span class="grow"><a href="#/concept/${o.id}"><b>${relLabel(l.relation)}: ${o.name}</b></a>
    <small>${l.why}${o.book_id && o.book_id !== c.book_id ? ` · from ${getBook(o.book_id)?.title}` : ''}</small>
    <small>${st === 'suggested' ? html`<span class="bc-cite cite-warn">suggested${l.confidence ? ` · ${l.confidence} confidence` : ''}</span>` : html`<span class="bc-cite cite-ok">${l.created_by === 'ai' ? 'accepted' : 'your link'}</span>`}
      ${srcs.map(x => html` <a href="${x.url}" target="_blank" rel="noopener noreferrer">${x.title || 'source'}</a>`)}</small>
    ${st === 'suggested' ? html`<span class="bc-row" style="margin-top:6px"><button class="bc-btn small" data-link-act="accept" data-id="${l.id}">Accept</button><button class="bc-btn small ghost" data-link-act="edit" data-id="${l.id}">Edit</button><button class="bc-btn small quiet" data-link-act="reject" data-id="${l.id}">Reject</button></span>`
      : html`<span class="bc-row" style="margin-top:4px"><button class="bc-btn small quiet" data-link-act="edit" data-id="${l.id}">Edit</button></span>`}</span></div></li>`;
}

function linkSheet(c, l = null) {
  const others = S.concepts.filter(x => x.id !== c.id).sort((a, b) => a.name.localeCompare(b.name));
  const other = l ? (l.a === c.id ? l.b : l.a) : null;
  const s = sheet(html`<h2>${l ? 'Edit connection' : `Link “${c.name}” to…`}</h2><form id="lf">
    <label class="bc-field"><span>Concept</span><select name="b" required ${l ? raw('disabled') : ''}>${others.map(o => html`<option value="${o.id}" ${o.id === other ? raw('selected') : ''}>${o.name}${o.book_id ? ` — ${getBook(o.book_id)?.title}` : ''}</option>`)}</select></label>
    <label class="bc-field"><span>How are they related?</span><select name="relation">${RELATIONS.map(([v, t]) => html`<option value="${v}" ${l?.relation === v ? raw('selected') : ''}>${t}</option>`)}</select></label>
    <label class="bc-field"><span>Why? (required — a connection needs a reason)</span><textarea name="why" required minlength="10" style="min-height:70px">${l?.why || ''}</textarea></label>
    <div class="bc-row end">${l && l.status !== 'rejected' ? html`<button type="button" class="bc-btn quiet" id="lf-rej">Reject</button>` : ''}<button class="bc-btn">${l ? 'Save and accept' : 'Link'}</button></div></form>`);
  s.el.querySelector('#lf-rej')?.addEventListener('click', async () => { await save('concept_links', { id: l.id, status: 'rejected', reviewed_at: new Date().toISOString(), _expect_updated_at: l.updated_at }); s.close(); go(`#/concept/${c.id}`); });
  s.el.querySelector('#lf').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    const row = l ? { id: l.id, relation: f.relation, why: f.why.trim(), status: 'accepted', reviewed_at: new Date().toISOString(), _expect_updated_at: l.updated_at }
      : { a: c.id, b: f.b, relation: f.relation, why: f.why.trim(), created_by: 'me', status: 'accepted', reviewed_at: new Date().toISOString() };
    try { await save('concept_links', row); s.close(); go(`#/concept/${c.id}`); }
    catch (err) { toast(/unique|duplicate/i.test(err.message) ? 'Those two are already linked.' : err.message, 'error'); }
  };
}

function compareSheet(b) {
  const others = studyBooks().filter(x => x.id !== b.id);
  const s = sheet(html`<h2>Compare authors</h2><p class="bc-muted">The tutor will compare the two books' arguments — agreements, disagreements, assumptions and evidence — using what you've scanned and the concepts you've saved, and it will say when it's going beyond them.</p>
    <label class="bc-field"><span>Compare ${b.title} with</span><select id="cmp">${others.map(o => html`<option value="${o.id}">${o.title}</option>`)}</select></label>
    <div class="bc-row end"><button class="bc-btn" id="cmp-go">Compare</button></div>`);
  s.el.querySelector('#cmp-go').onclick = () => { const o = s.el.querySelector('#cmp').value; s.close(); go(`#/tutor?book=${b.id}&compare=${o}`); };
}

// ---------------- notes (shared) ----------------
export function renderNotes(el, scope, refresh, { compact = false } = {}) {
  const match = n => Object.entries(scope).every(([k, v]) => !v || n[k] === v);
  const notes = S.notes.filter(match);
  const kinds = { note: 'Note', highlight: 'Highlight', question: 'Question', observation: 'Observation', explanation: 'My explanation', voice: 'Voice note', journal: 'Journal' };
  el.innerHTML = String(html`
    <div class="bc-row between"><h3>${compact ? 'Notes' : 'Your notes'}</h3>${!compact ? html`<input class="bc-input" id="n-search" placeholder="Search notes" style="max-width:240px;min-height:38px">` : ''}</div>
    <form id="n-add" class="bc-stack" style="margin:10px 0 14px">
      <textarea class="bc-input" name="body" placeholder="Write a note, a highlight, a question…" style="min-height:${compact ? 70 : 90}px" maxlength="20000"></textarea>
      <div class="bc-row between"><div class="bc-row"><select class="bc-input" name="kind" style="width:auto;min-height:38px">${Object.entries(kinds).filter(([k]) => k !== 'journal').map(([k, l]) => html`<option value="${k}">${l}</option>`)}</select>
        <input class="bc-input" name="page_ref" placeholder="Page" style="width:90px;min-height:38px"></div>
        <div class="bc-row"><button type="button" class="bc-btn quiet small" id="n-voice">${icon('mic', 16)} Speak</button><button class="bc-btn small">Add</button></div></div>
    </form>
    <ul class="bc-list" id="n-list">${notes.map(n => html`<li data-text="${(n.body + ' ' + (n.page_ref || '')).toLowerCase()}"><div class="bc-item" style="cursor:default;align-items:flex-start"><span class="grow"><small>${kinds[n.kind] || n.kind}${n.page_ref ? ` · ${n.page_ref}` : ''} · ${fmtDate(n.created_at)} ${n.source === 'ai' ? '· AI' : ''}</small><div class="bc-read" style="white-space:pre-wrap;margin-top:4px">${n.body}</div></span>
      <span class="bc-row" style="gap:2px"><button class="bc-btn quiet small" data-edit="${n.id}" aria-label="Edit">${icon('edit', 14)}</button><button class="bc-btn quiet small" data-del="${n.id}" aria-label="Delete">${icon('trash', 14)}</button></span></div></li>`)}</ul>
    ${!notes.length ? html`<p class="bc-muted bc-small">No notes yet.</p>` : ''}
    ${!compact && notes.length ? html`<button class="bc-btn quiet small" id="n-export">Export notes (.md)</button>` : ''}`);
  el.querySelector('#n-add').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    if (!f.body.trim()) return;
    await save('notes', { ...Object.fromEntries(Object.entries(scope).filter(([, v]) => v)), kind: f.kind, body: f.body.trim(), page_ref: f.page_ref.trim() || null, source: 'me' });
    refresh();
  };
  el.querySelector('#n-voice').onclick = async e => {
    const { listen, speechSupported } = await import('../speech.js');
    if (!speechSupported()) return toast('Voice input isn’t available in this browser.', 'error');
    const ta = el.querySelector('#n-add textarea'), btn = e.currentTarget, start = ta.value;
    if (btn._rec) { btn._rec.stop(); btn._rec = null; btn.innerHTML = String(html`${icon('mic', 16)} Speak`); return; }
    el.querySelector('#n-add [name=kind]').value = 'voice';
    btn.innerHTML = '■ Stop';
    btn._rec = listen({ onText: (t, i) => { ta.value = (start ? start + ' ' : '') + t + (i ? ' ' + i : ''); }, onError: err => toast(err.message, 'error'), onEnd: () => { btn.innerHTML = String(html`${icon('mic', 16)} Speak`); btn._rec = null; } });
  };
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (await confirmBox('Delete this note?')) { await remove('notes', b.dataset.del); refresh(); } });
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
    const n = S.notes.find(x => x.id === b.dataset.edit);
    const s = sheet(html`<h2>Edit note</h2><textarea class="bc-input" id="ne" style="min-height:180px">${n.body}</textarea><div class="bc-row end" style="margin-top:12px"><button class="bc-btn" id="ns">Save</button></div>`);
    s.el.querySelector('#ns').onclick = async () => { await save('notes', { id: n.id, body: s.el.querySelector('#ne').value.trim() || n.body }); s.close(); refresh(); };
  });
  el.querySelector('#n-search')?.addEventListener('input', e => { const q = e.target.value.toLowerCase(); el.querySelectorAll('#n-list > li').forEach(li => { li.hidden = q && !li.dataset.text.includes(q); }); });
  el.querySelector('#n-export')?.addEventListener('click', () => {
    const txt = notes.map(n => `## ${kinds[n.kind] || n.kind}${n.page_ref ? ` (${n.page_ref})` : ''} — ${fmtDate(n.created_at)}\n\n${n.body}\n`).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/markdown' })); a.download = 'book-club-notes.md'; a.click();
  });
}

export { bookView as book };
