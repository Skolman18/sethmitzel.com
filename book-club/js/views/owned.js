// Personal Library: every book you own, whether or not you're studying it.
// Owned books share the books table with My Books (owned / studying flags), so a book you own can start
// being studied with one tap and keeps everything when it does.
import { html, raw, icon, cover, toast, sheet, confirmBox, plural, $ } from '../ui.js';
import { searchBooks } from '../api.js';
import { S, save, remove, ownedBooks, conceptsOf, savePrefs } from '../store.js';
import { back, loading } from './common.js';
import { go } from '../app.js';

export const FORMATS = [['hardcover', 'Hardcover'], ['paperback', 'Paperback'], ['ebook', 'E-book'], ['audiobook', 'Audiobook'], ['other', 'Other']];
const READ = [['want', 'Not read yet'], ['reading', 'Reading'], ['finished', 'Read'], ['paused', 'Set aside']];
const fmtLabel = f => (FORMATS.find(x => x[0] === f) || [null, ''])[1];
const readLabel = s => (READ.find(x => x[0] === s) || [null, ''])[1];
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Same book already in your account? Match on ISBN, else title + first author.
export function findExisting(b) {
  const isbn = String(b.isbn || '').replace(/[^0-9Xx]/g, '');
  return S.books.find(x => (isbn && String(x.isbn || '').replace(/[^0-9Xx]/g, '') === isbn)
    || (norm(x.title) === norm(b.title) && norm((x.authors || [])[0]) === norm((b.authors || [])[0])));
}

export function render(main, _, q) {
  const all = ownedBooks();
  const f = { q: q.q || '', fmt: q.fmt || '', read: q.read || '', shelf: q.shelf || '', sort: q.sort || 'title' };
  const shelves = [...new Set(all.map(b => (b.shelf || '').trim()).filter(Boolean))].sort();
  let list = all.filter(b => (!f.fmt || b.format === f.fmt) && (!f.read || b.status === f.read) && (!f.shelf || (b.shelf || '').trim() === f.shelf)
    && (!f.q || norm([b.title, b.subtitle, ...(b.authors || []), b.isbn, b.shelf].join(' ')).includes(norm(f.q))));
  const key = { title: b => norm(b.title).replace(/^(the|a|an) /, ''), author: b => norm(((b.authors || [])[0] || '').split(' ').pop()), added: b => -Date.parse(b.created_at || 0) }[f.sort] || (b => norm(b.title));
  list = list.slice().sort((a, b) => { const x = key(a), y = key(b); return x < y ? -1 : x > y ? 1 : 0; });
  const qs = o => '#/owned?' + new URLSearchParams(Object.entries({ ...f, ...o }).filter(([k, v]) => v && !(k === 'sort' && v === 'title')));
  const counts = { studying: all.filter(b => b.studying !== false).length, read: all.filter(b => b.status === 'finished').length };

  main.innerHTML = String(html`
  <div class="bc-row between"><div><div class="bc-eyebrow">Personal Library</div><h1>Books you own</h1></div>
    <a class="bc-btn" href="#/owned/add">${icon('plus', 18)} Add books</a></div>
  <p class="bc-lead">${all.length ? html`${plural(all.length, 'book')} on your shelves${counts.read ? ` · ${counts.read} read` : ''}${counts.studying ? ` · ${counts.studying} in My Books` : ''}.` : 'A catalogue of every book you own — separate from what you’re studying.'}</p>
  ${all.length ? html`
  <form id="ow-f" class="bc-row" style="flex-wrap:wrap;gap:8px;margin:8px 0 18px" role="search">
    <input class="bc-input" name="q" value="${f.q}" placeholder="Search title, author, ISBN, shelf" aria-label="Search your library" style="flex:1 1 220px;min-height:40px">
    <select class="bc-input" name="fmt" aria-label="Format" style="width:auto;min-height:40px"><option value="">All formats</option>${FORMATS.map(([v, l]) => html`<option value="${v}" ${f.fmt === v ? raw('selected') : ''}>${l}</option>`)}</select>
    <select class="bc-input" name="read" aria-label="Read status" style="width:auto;min-height:40px"><option value="">Read or not</option>${READ.map(([v, l]) => html`<option value="${v}" ${f.read === v ? raw('selected') : ''}>${l}</option>`)}</select>
    ${shelves.length ? html`<select class="bc-input" name="shelf" aria-label="Shelf" style="width:auto;min-height:40px"><option value="">Every shelf</option>${shelves.map(v => html`<option ${f.shelf === v ? raw('selected') : ''}>${v}</option>`)}</select>` : ''}
    <select class="bc-input" name="sort" aria-label="Sort" style="width:auto;min-height:40px">${[['title', 'Title A–Z'], ['author', 'Author A–Z'], ['added', 'Recently added']].map(([v, l]) => html`<option value="${v}" ${f.sort === v ? raw('selected') : ''}>${l}</option>`)}</select>
  </form>
  ${list.length ? html`<div class="bc-shelf" style="flex-wrap:wrap">${list.map(b => html`<button class="bc-bookcard" data-b="${b.id}" style="text-align:left">${cover(b)}<b>${b.title}</b><small>${(b.authors || []).join(', ')}</small>
      <small>${[fmtLabel(b.format), readLabel(b.status), b.shelf].filter(Boolean).join(' · ')}</small>${b.studying !== false ? html`<small><span class="bc-tag">in My Books</span></small>` : ''}</button>`)}</div>`
    : html`<p class="bc-muted">No books match. <a href="#/owned">Clear the filters</a>.</p>`}`
  : html`<div class="bc-card bc-empty"><h3>Start your catalogue</h3><p>Search by title, type an ISBN, or photograph barcodes one after another. Books you're already studying can be marked as owned too.</p><a class="bc-btn" href="#/owned/add">Add books</a></div>`}`);
  const form = $('#ow-f');
  if (form) {
    form.onsubmit = e => { e.preventDefault(); go(qs({ q: form.q.value.trim() })); };
    form.querySelectorAll('select').forEach(s => s.onchange = () => go(qs({ [s.name]: s.value, q: form.q.value.trim() })));
  }
  main.querySelectorAll('[data-b]').forEach(el => el.onclick = () => detailSheet(S.books.find(b => b.id === el.dataset.b), () => render(main, _, q)));
}

// Details you'd want for a book you own, plus moving it in and out of My Books.
export function detailSheet(b, refresh) {
  const studying = b.studying !== false, hasStudy = conceptsOf(b.id).length > 0 || S.pages.some(p => p.book_id === b.id) || S.notes.some(n => n.book_id === b.id);
  const s = sheet(html`<div class="bc-row" style="gap:16px;align-items:flex-start">${cover(b, 'sm')}<div><h2 style="margin:0">${b.title}</h2><p class="bc-muted" style="margin:4px 0">${(b.authors || []).join(', ')}${b.pub_year ? ` · ${b.pub_year}` : ''}</p>${b.isbn ? html`<p class="bc-small bc-muted" style="margin:0">ISBN ${b.isbn}</p>` : ''}</div></div>
    <form id="ow-d" style="margin-top:14px">${ownedFields(b)}
      <div class="bc-row between" style="margin-top:6px;flex-wrap:wrap;gap:8px">
        <span class="bc-row" style="gap:8px">${studying ? html`<a class="bc-btn ghost" href="#/book/${b.id}">Open in My Books</a>` : html`<button type="button" class="bc-btn ghost" id="ow-study">Study this book</button>`}
          <button type="button" class="bc-btn quiet" id="ow-rm">Remove from Personal Library</button></span>
        <button class="bc-btn">Save</button></div></form>`);
  s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', s.close));
  s.el.querySelector('#ow-d').onsubmit = async e => {
    e.preventDefault();
    try { await save('books', { id: b.id, ...readOwnedFields(e.target), _expect_updated_at: b.updated_at }); s.close(); toast('Saved.'); refresh(); }
    catch (err) { toast(err.message, 'error'); }
  };
  s.el.querySelector('#ow-study')?.addEventListener('click', async () => {
    try { await save('books', { id: b.id, studying: true, status: b.status === 'finished' ? 'finished' : 'reading', started_on: b.started_on || new Date().toISOString().slice(0, 10) }); s.close(); toast('Added to My Books.'); go(`#/book/${b.id}`); }
    catch (err) { toast(err.message, 'error'); }
  });
  s.el.querySelector('#ow-rm').onclick = async () => {
    try {
      if (studying) { await save('books', { id: b.id, owned: false }); s.close(); toast('Removed from your Personal Library. It’s still in My Books.'); return refresh(); }
      if (hasStudy) { await save('books', { id: b.id, owned: false, studying: true }); s.close(); toast('Removed here. It has study notes, so it was kept in My Books.'); return refresh(); }
      if (!await confirmBox(`Remove “${b.title}” from your Personal Library?`, 'Remove')) return;
      await remove('books', b.id); s.close(); toast('Removed.'); refresh();
    } catch (err) { toast(err.message, 'error'); }
  };
}

function ownedFields(b, last = {}) {
  const fmt = b.format || last.format || '', read = b.id ? b.status : (b.status && b.status !== 'reading' ? b.status : 'want');
  return html`<div class="bc-grid two" style="gap:0 14px">
      <label class="bc-field"><span>Format</span><select name="format"><option value="">—</option>${FORMATS.map(([v, l]) => html`<option value="${v}" ${fmt === v ? raw('selected') : ''}>${l}</option>`)}</select></label>
      <label class="bc-field"><span>Have you read it?</span><select name="status">${READ.map(([v, l]) => html`<option value="${v}" ${read === v ? raw('selected') : ''}>${l}</option>`)}</select></label>
      <label class="bc-field"><span>Where it is (shelf, room, box)</span><input name="shelf" maxlength="200" value="${b.shelf ?? last.shelf ?? ''}" placeholder="Office, top shelf"></label>
      <label class="bc-field"><span>Got it on (optional)</span><input name="acquired_on" type="date" value="${b.acquired_on || ''}"></label>
    </div>
    <label class="bc-field"><span>Notes (edition, signed, lent to someone…)</span><textarea name="owned_note" maxlength="4000" style="min-height:60px">${b.owned_note || ''}</textarea></label>`;
}
function readOwnedFields(form) {
  const f = Object.fromEntries(new FormData(form));
  return { format: f.format || null, status: f.status || 'want', shelf: (f.shelf || '').trim() || null, acquired_on: f.acquired_on || null, owned_note: (f.owned_note || '').trim() || null };
}

// ---------------- adding ----------------
export function add(main) {
  const last = S.prefs.owned_last || {};
  main.innerHTML = String(html`${back('#/owned', 'Personal Library')}
  <div class="bc-eyebrow" style="margin-top:12px">Personal Library</div><h1>Add books you own</h1>
  <div class="bc-split">
    <div class="bc-card">
      <form id="oa-search" class="bc-row" style="flex-wrap:nowrap" role="search">
        <input class="bc-input" name="q" placeholder="Title, author, or ISBN" aria-label="Search for a book" autocomplete="off">
        <button class="bc-btn" aria-label="Search">${icon('search', 18)}</button>
      </form>
      <div class="bc-row" style="margin-top:10px">
        <label class="bc-btn ghost small">${icon('barcode', 16)} Photograph a barcode<input type="file" accept="image/*" capture="environment" id="oa-barcode" hidden></label>
        <button class="bc-btn quiet small" id="oa-manual">Enter it by hand</button>
      </div>
      <div id="oa-results" style="margin-top:14px" aria-live="polite"></div>
    </div>
    <div class="bc-card tint">
      <h3>Cataloguing a whole shelf</h3>
      <p class="bc-small">Tap <b>+</b> to add a book — that's it. Photograph barcodes one after another and each match is added as soon as it's read. Format, shelf and notes are optional: tap <b>Details</b> on a book whenever you want to add them.</p>
      <p class="bc-small">Books you add here don't show up in My Books or your study sessions until you choose “Study this book.”</p>
      <p class="bc-small bc-muted" id="oa-count">${plural(ownedBooks().length, 'book')} so far.</p>
    </div>
  </div>`);
  const results = $('#oa-results');
  const show = items => {
    results.innerHTML = items.length ? String(html`<ul class="bc-list">${items.map((b, i) => { const ex = findExisting(b); return html`<li><div class="bc-item" style="cursor:default">${cover(b, 'sm')}<span class="grow"><b>${b.title}</b><small>${[(b.authors || []).join(', '), b.pub_year, b.publisher].filter(Boolean).join(' · ')}</small></span>
        <span class="bc-row" style="gap:6px;flex-wrap:nowrap" data-slot="${i}">${ex?.owned ? added(ex, true) : html`<button class="bc-iconbtn bc-add" data-i="${i}" aria-label="Add ${b.title} to your Personal Library">${icon('plus', 22)}</button>`}</span></div></li>`; })}</ul>`)
      : String(html`<p class="bc-muted">No matches. Try different words, or <a href="#" data-manual>enter it by hand</a>.</p>`);
    results.querySelectorAll('[data-i]').forEach(x => x.onclick = () => quickAdd(items[+x.dataset.i], results.querySelector(`[data-slot="${x.dataset.i}"]`)));
    wireDetails(results);
    results.querySelector('[data-manual]')?.addEventListener('click', e => { e.preventDefault(); addSheet({}, last, done); });
  };
  const done = () => { results.innerHTML = ''; $('#oa-search').q.value = ''; $('#oa-count').textContent = `${plural(ownedBooks().length, 'book')} so far.`; $('#oa-search').q.focus(); };
  const run = async qq => {
    if (!qq.trim()) return;
    results.innerHTML = String(loading('Searching…'));
    try { show(await searchBooks(qq)); } catch (e) { results.innerHTML = String(html`<p class="bc-note bad">${e.message}</p>`); }
  };
  $('#oa-search').onsubmit = e => { e.preventDefault(); run(e.target.q.value); };
  $('#oa-manual').onclick = () => addSheet({}, last, done);
  $('#oa-barcode').onchange = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    results.innerHTML = String(loading('Reading the barcode…'));
    try {
      const { fileToCanvas, readBarcode } = await import('../scan.js');
      const code = await readBarcode(await fileToCanvas(file));
      if (!code) { results.innerHTML = String(html`<p class="bc-note">Couldn't read a barcode in that photo. Try again closer and in good light, or type the ISBN.</p>`); return; }
      $('#oa-search').q.value = code;
      const found = await searchBooks(code).catch(() => []);
      show(found);
      // one exact match from a barcode: add it straight away, ready for the next photo
      if (found.length === 1 && !findExisting(found[0])?.owned) results.querySelector('[data-i="0"]')?.click();
    } catch (err) { results.innerHTML = String(html`<p class="bc-note bad">${err.message}</p>`); }
  };
}

const added = (b, already = false) => html`<span class="bc-cite cite-ok">${already ? 'Owned' : 'Added'} ✓</span><button class="bc-btn quiet small" data-details="${b.id}">Details</button>`;
function wireDetails(root) {
  root.querySelectorAll('[data-details]').forEach(x => x.onclick = () => detailSheet(S.books.find(b => b.id === x.dataset.details), () => {}));
}

// One tap: the book is saved as owned (not studying), nothing else asked. A book already in My Books is
// marked as owned instead of being added twice.
async function quickAdd(found, slot) {
  const btn = slot.querySelector('[data-i]');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="bc-spin"></span>'; }
  const ex = findExisting(found);
  try {
    let saved;
    if (ex?.owned) saved = ex;
    else if (ex) [saved] = await save('books', { id: ex.id, owned: true });
    else [saved] = await save('books', { title: String(found.title || '').slice(0, 300), subtitle: found.subtitle || null, authors: found.authors || [], isbn: (found.isbn || '').replace(/[^0-9Xx]/g, '') || null,
      pub_year: found.pub_year || null, publisher: found.publisher || null, total_pages: found.total_pages || null, subjects: found.subjects || [], cover_url: found.cover_url || null,
      owned: true, studying: false, status: 'want' });
    slot.innerHTML = String(added(saved, ex?.owned));
    wireDetails(slot);
    const n = document.getElementById('oa-count'); if (n) n.textContent = `${plural(ownedBooks().length, 'book')} so far.`;
    toast(ex?.owned ? `“${saved.title}” is already in your library.` : `Added “${saved.title}”.`);
  } catch (err) {
    if (btn) { btn.disabled = false; btn.innerHTML = String(icon('plus', 22)); }
    toast(/duplicate|unique/i.test(err.message) ? 'That book is already in your account.' : `Not added: ${err.message}`, 'error');
  }
}

function addSheet(found, last, done) {
  const ex = found.title ? findExisting(found) : null;
  if (ex?.owned) { toast(`“${ex.title}” is already in your Personal Library.`); return detailSheet(ex, done); }
  const b = ex || found;
  const s = sheet(html`<h2>${ex ? 'Mark as owned' : 'Add to your Personal Library'}</h2>
    <form id="oa-f">
      ${ex ? html`<p>${cover(ex, 'sm')} <b>${ex.title}</b> is already in My Books. This marks it as a book you own.</p>` : html`
      <label class="bc-field"><span>Title</span><input name="title" required maxlength="300" value="${b.title || ''}"></label>
      <label class="bc-field"><span>Author(s), comma-separated</span><input name="authors" value="${(b.authors || []).join(', ')}"></label>
      <div class="bc-grid two" style="gap:0 14px">
        <label class="bc-field"><span>ISBN</span><input name="isbn" inputmode="numeric" value="${b.isbn || ''}"></label>
        <label class="bc-field"><span>Year</span><input name="pub_year" type="number" min="0" max="2100" value="${b.pub_year || ''}"></label>
      </div>`}
      ${ownedFields(ex ? { ...ex, format: ex.format } : {}, last)}
      <label class="bc-row bc-small" style="gap:8px;margin:4px 0 12px">${ex ? '' : html`<input type="checkbox" name="study" style="width:20px;height:20px"> Also add it to My Books to study`}</label>
      <div class="bc-row end"><button type="button" class="bc-btn ghost" data-cancel>Cancel</button><button class="bc-btn">${ex ? 'Mark as owned' : 'Add'}</button></div>
    </form>`);
  s.el.querySelector('[data-cancel]').onclick = s.close;
  s.el.querySelector('#oa-f').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), own = readOwnedFields(e.target);
    const list = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
    const row = ex ? { id: ex.id, owned: true, format: own.format, shelf: own.shelf, acquired_on: own.acquired_on, owned_note: own.owned_note }
      : { title: f.title.trim(), authors: list(f.authors), isbn: (f.isbn || '').replace(/[^0-9Xx]/g, '') || null, pub_year: +f.pub_year || null,
          subtitle: b.subtitle || null, publisher: b.publisher || null, total_pages: b.total_pages || null, subjects: b.subjects || [], cover_url: b.cover_url || null,
          owned: true, studying: !!f.study, ...own, ...(f.study && own.status === 'want' ? { status: 'reading', started_on: new Date().toISOString().slice(0, 10) } : {}) };
    try {
      const [saved] = await save('books', row);
      S.prefs.owned_last = { format: own.format, shelf: own.shelf };
      savePrefs({ owned_last: S.prefs.owned_last }).catch(() => {});
      Object.assign(last, S.prefs.owned_last);
      s.close(); toast(`Added “${saved.title}”.`); done();
    } catch (err) { toast(/duplicate|unique/i.test(err.message) ? 'That book is already in your account.' : err.message, 'error'); }
  };
}
