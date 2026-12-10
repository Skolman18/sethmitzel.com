// Scan pages: capture → tidy up (crop, rotate, order) → read the text → check it → save with page numbers.
import { html, raw, icon, toast, sheet, $, $$ } from '../ui.js';
import { ai } from '../api.js';
import { S, save, book as getBook, chapter as getChapter, chaptersOf, chapterForPage } from '../store.js';
import { back, loading, aiState } from './common.js';
import { go, onLeave } from '../app.js';
import * as X from '../scan.js';

let st = null;   // current scan session (kept while you move between steps)

export async function render(main, _, q) {
  if (!st || (q.book && st.bookId !== q.book)) st = { bookId: q.book || S.books.find(b => b.status === 'reading')?.id || S.books[0]?.id || '', chapterId: q.chapter || '', startPage: '', pages: [], step: 'capture', batch: crypto.randomUUID() };
  if (q.chapter) st.chapterId = q.chapter;
  if (!st.startPage && st.chapterId) st.startPage = getChapter(st.chapterId)?.start_page || '';
  if (st.step === 'capture') return capture(main);
  if (st.step === 'read') return read(main);
}

function capture(main) {
  const chs = st.bookId ? chaptersOf(st.bookId) : [];
  main.innerHTML = String(html`
  ${back(st.bookId ? `#/book/${st.bookId}` : '#/', st.bookId ? getBook(st.bookId)?.title : 'Home')}
  <div class="bc-eyebrow" style="margin-top:12px">Scan</div><h1>Photograph your pages</h1>
  <p class="bc-lead">Take one photo per page — as many as you like, in order. Book Club reads the text on your device; the photos are never uploaded.</p>
  <div class="bc-split">
    <div class="bc-stack">
      <div class="bc-card">
        <div class="bc-grid two" style="gap:0 14px">
          <label class="bc-field"><span>Book</span><select id="sc-book">${S.books.length ? '' : html`<option value="">— add a book first —</option>`}${S.books.map(b => html`<option value="${b.id}" ${b.id === st.bookId ? raw('selected') : ''}>${b.title}</option>`)}</select></label>
          <label class="bc-field"><span>Chapter</span><select id="sc-ch"><option value="">Match by page number</option>${chs.map(c => html`<option value="${c.id}" ${c.id === st.chapterId ? raw('selected') : ''}>${c.label ? c.label + ' — ' : ''}${c.title}</option>`)}</select></label>
        </div>
        <label class="bc-field"><span>First page number in these photos (the rest count up from it)</span><input id="sc-start" type="number" min="0" inputmode="numeric" value="${st.startPage}" placeholder="e.g. 32"></label>
        <div class="bc-row">
          <button class="bc-btn big" id="sc-cam">${icon('camera', 20)} Open camera</button>
          <label class="bc-btn big ghost">${icon('plus', 20)} Take or choose photos<input type="file" id="sc-files" accept="image/*" multiple hidden></label>
        </div>
        <div id="sc-live" hidden style="margin-top:16px">
          <div class="bc-viewfinder"><video id="sc-video" playsinline muted></video><div class="frame"></div></div>
          <div class="bc-row" style="justify-content:center;gap:24px;margin-top:14px"><button class="bc-btn ghost" id="sc-stop">Done</button><button class="bc-shutter" id="sc-snap" aria-label="Take photo"></button><span class="bc-muted bc-small" id="sc-count" style="min-width:60px">0 pages</span></div>
        </div>
      </div>
      <div class="bc-card" ${st.pages.length ? '' : raw('hidden')} id="sc-review">
        <div class="bc-row between"><h3 id="sc-n">${st.pages.length} pages</h3><div class="bc-row"><label class="bc-row bc-small" style="gap:6px"><input type="checkbox" id="sc-enh" checked> Clarity boost</label><button class="bc-btn" id="sc-read">Read the text →</button></div></div>
        <p class="bc-small bc-muted">Tap a page to crop or straighten it. Use the arrows to fix the order.</p>
        <div class="bc-thumbs" id="sc-thumbs"></div>
      </div>
    </div>
    <div class="bc-card tint bc-small">
      <h3>For a clean read</h3>
      <ul class="bc-ml"><li>Lay the book flat in good, even light.</li><li>Fill the frame with one page; hold the phone straight above it.</li><li>Pages are cropped to their edges automatically — check the crop if the photo has a busy background.</li><li>Up to ${X.MAX_PAGES} pages at a time.</li></ul>
      <p class="bc-muted">For your own study only: Book Club keeps the text for your notes and quizzes and never shares it.</p>
    </div>
  </div>`);

  const thumbs = () => {
    $('#sc-review').hidden = !st.pages.length;
    $('#sc-n').textContent = `${st.pages.length} page${st.pages.length === 1 ? '' : 's'}`;
    const start = +$('#sc-start').value || null;
    $('#sc-thumbs').innerHTML = String(html`${st.pages.map((p, i) => html`<div class="bc-thumb">
      <img src="${p.thumb}" alt="Page ${i + 1}" data-crop="${i}">
      <input class="bc-input" type="number" inputmode="numeric" placeholder="Page #" value="${p.pageNumber ?? (start != null ? start + i : '')}" data-pn="${i}" aria-label="Page number">
      <div class="bc-row"><button class="bc-btn quiet small" data-up="${i}" aria-label="Move earlier">↑</button><button class="bc-btn quiet small" data-rot="${i}" aria-label="Rotate">⟳</button><button class="bc-btn quiet small" data-down="${i}" aria-label="Move later">↓</button><button class="bc-btn quiet small" data-del="${i}" aria-label="Delete">${icon('trash', 14)}</button></div></div>`)}`);
    $$('[data-pn]').forEach(x => x.onchange = () => { st.pages[+x.dataset.pn].pageNumber = x.value === '' ? null : +x.value; });
    $$('[data-up]').forEach(x => x.onclick = () => { const i = +x.dataset.up; if (i > 0) { [st.pages[i - 1], st.pages[i]] = [st.pages[i], st.pages[i - 1]]; thumbs(); } });
    $$('[data-down]').forEach(x => x.onclick = () => { const i = +x.dataset.down; if (i < st.pages.length - 1) { [st.pages[i + 1], st.pages[i]] = [st.pages[i], st.pages[i + 1]]; thumbs(); } });
    $$('[data-del]').forEach(x => x.onclick = () => { st.pages.splice(+x.dataset.del, 1); thumbs(); });
    $$('[data-rot]').forEach(x => x.onclick = () => { const p = st.pages[+x.dataset.rot]; p.rot = (p.rot + 90) % 360; refreshPage(p); thumbs(); });
    $$('[data-crop]').forEach(x => x.onclick = () => cropSheet(st.pages[+x.dataset.crop], thumbs));
  };
  thumbs();

  const addCanvas = c => {
    if (st.pages.length >= X.MAX_PAGES) { toast(`That's ${X.MAX_PAGES} pages — read these first, then scan more.`, 'error'); return false; }
    const p = { orig: c, rot: 0, tilt: 0, box: X.detectPage(c), pageNumber: null };
    refreshPage(p); st.pages.push(p); return true;
  };
  $('#sc-book').onchange = e => { st.bookId = e.target.value; st.chapterId = ''; capture(main); };
  $('#sc-ch').onchange = e => { st.chapterId = e.target.value; const c = getChapter(st.chapterId); if (c?.start_page && !$('#sc-start').value) { $('#sc-start').value = c.start_page; st.startPage = c.start_page; } thumbs(); };
  $('#sc-start').oninput = e => { st.startPage = e.target.value; st.pages.forEach(p => { p.pageNumber = null; }); thumbs(); };
  $('#sc-files').onchange = async e => {
    const files = [...e.target.files];
    for (const f of files) { try { if (!addCanvas(await X.fileToCanvas(f))) break; } catch (err) { toast(err.message, 'error'); } }
    e.target.value = ''; thumbs();
  };
  let stopCam = null;
  const endCam = () => { stopCam?.(); stopCam = null; $('#sc-live').hidden = true; };
  onLeave(endCam);
  $('#sc-cam').onclick = async () => {
    try { $('#sc-live').hidden = false; stopCam = await X.openCamera($('#sc-video')); $('#sc-live').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    catch (err) { $('#sc-live').hidden = true; toast(err.name === 'NotAllowedError' ? 'Camera permission was denied. Allow it in your browser settings, or use “Take or choose photos.”' : err.message, 'error'); }
  };
  $('#sc-stop').onclick = endCam;
  $('#sc-snap').onclick = () => {
    const v = $('#sc-video'); if (!v.videoWidth) return;
    if (addCanvas(X.toCanvas(v, 2400))) { $('#sc-count').textContent = `${st.pages.length} page${st.pages.length > 1 ? 's' : ''}`; v.style.opacity = .3; setTimeout(() => { v.style.opacity = 1; }, 120); thumbs(); }
  };
  $('#sc-read').onclick = () => {
    if (!st.bookId) return toast('Pick a book first.', 'error');
    const start = +$('#sc-start').value || null;
    st.pages.forEach((p, i) => { if (p.pageNumber == null && start != null) p.pageNumber = start + i; p.enhance = $('#sc-enh').checked; });
    endCam(); st.step = 'read'; render(main, [], {});
  };
}

function refreshPage(p) {
  let c = X.rotate(p.orig, p.rot);
  if (p.tilt) c = X.straighten(c, p.tilt);
  if (p.box) c = X.crop(c, p.box);
  p.canvas = c;
  const t = X.toCanvas(c, 420);
  p.thumb = t.toDataURL('image/jpeg', 0.75);
  p.text = null;
}

function cropSheet(p, done) {
  const full = X.straighten(X.rotate(p.orig, p.rot), p.tilt || 0);
  const box = { ...(p.box || { x: 0.03, y: 0.03, w: 0.94, h: 0.94 }) };
  const s = sheet(html`<h2>Crop and straighten</h2>
    <div class="bc-cropper" id="cr"><img src="${X.toCanvas(full, 1200).toDataURL('image/jpeg', 0.8)}" alt=""><div class="bc-cropbox"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div>
    <label class="bc-field" style="margin-top:14px"><span>Straighten</span><input type="range" min="-10" max="10" step="0.5" value="${p.tilt || 0}" id="cr-tilt"></label>
    <div class="bc-row between"><div class="bc-row"><button class="bc-btn ghost small" id="cr-auto">Find page edges</button><button class="bc-btn quiet small" id="cr-all">Whole photo</button></div><button class="bc-btn" id="cr-ok">Done</button></div>`, { wide: true });
  const wrap = s.el.querySelector('#cr'), img = wrap.querySelector('img'), bx = wrap.querySelector('.bc-cropbox');
  const place = () => { const r = img.getBoundingClientRect(), w = wrap.getBoundingClientRect(); Object.assign(bx.style, { left: (r.left - w.left + box.x * r.width) + 'px', top: (r.top - w.top + box.y * r.height) + 'px', width: box.w * r.width + 'px', height: box.h * r.height + 'px' }); };
  img.onload = place; if (img.complete) place();
  let drag = null;
  wrap.addEventListener('pointerdown', e => { const h = e.target.dataset.h; drag = { h: h || 'move', x: e.clientX, y: e.clientY, b: { ...box } }; wrap.setPointerCapture(e.pointerId); });
  wrap.addEventListener('pointermove', e => {
    if (!drag) return; const r = img.getBoundingClientRect(); const dx = (e.clientX - drag.x) / r.width, dy = (e.clientY - drag.y) / r.height; const b = drag.b;
    const cl = v => Math.max(0, Math.min(1, v));
    if (drag.h === 'move') { box.x = cl(Math.min(b.x + dx, 1 - b.w)); box.y = cl(Math.min(b.y + dy, 1 - b.h)); }
    else {
      let x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
      if (drag.h.includes('w')) x1 = cl(Math.min(x1 + dx, x2 - .1)); if (drag.h.includes('e')) x2 = cl(Math.max(x2 + dx, x1 + .1));
      if (drag.h.includes('n')) y1 = cl(Math.min(y1 + dy, y2 - .1)); if (drag.h.includes('s')) y2 = cl(Math.max(y2 + dy, y1 + .1));
      Object.assign(box, { x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
    }
    place();
  });
  wrap.addEventListener('pointerup', () => { drag = null; });
  s.el.querySelector('#cr-tilt').onchange = e => { p.tilt = +e.target.value; s.close(); cropSheet(p, done); };
  s.el.querySelector('#cr-auto').onclick = () => { const d = X.detectPage(full); if (d) { Object.assign(box, d); place(); } else toast('No clear page edge found — drag the corners instead.'); };
  s.el.querySelector('#cr-all').onclick = () => { Object.assign(box, { x: 0, y: 0, w: 1, h: 1 }); place(); };
  s.el.querySelector('#cr-ok').onclick = () => { p.box = box.w > .99 && box.h > .99 ? null : { ...box }; refreshPage(p); s.close(); done(); };
}

async function read(main) {
  const b = getBook(st.bookId);
  main.innerHTML = String(html`
  <button class="bc-btn quiet small" id="rd-back">${icon('back', 16)} Back to photos</button>
  <div class="bc-eyebrow" style="margin-top:12px">${b.title}</div><h1>Check the text</h1>
  <p class="bc-lead">Fix anything the reader got wrong — what you save here is what your notes and quizzes are built from.</p>
  <div class="bc-card"><div id="rd-prog">${loading('Getting the reader ready (first time takes a moment)…')}</div><div id="rd-pages"></div>
    <div class="bc-row end" style="margin-top:16px"><button class="bc-btn big" id="rd-save" disabled>Save ${st.pages.length} page${st.pages.length > 1 ? 's' : ''}</button></div></div>`);
  $('#rd-back').onclick = () => { st.step = 'capture'; render(main, [], {}); };
  const box = $('#rd-pages');
  box.innerHTML = String(html`${st.pages.map((p, i) => html`<div class="bc-pagetext"><img src="${p.thumb}" alt="">
    <div><div class="bc-row between"><label class="bc-row bc-small" style="gap:8px">Page <input class="bc-input" type="number" style="width:96px;min-height:36px" data-pn="${i}" value="${p.pageNumber ?? ''}"></label><span class="bc-small bc-muted" id="rd-c${i}">waiting…</span></div>
    <textarea class="bc-input" data-tx="${i}" style="margin-top:8px" placeholder="Reading…" disabled></textarea>
    ${aiState.ready ? html`<button class="bc-btn quiet small" data-fix="${i}" hidden>Fix reading errors (AI)</button>` : ''}</div></div>`)}`);
  $$('[data-pn]').forEach(x => x.onchange = () => { st.pages[+x.dataset.pn].pageNumber = x.value === '' ? null : +x.value; });

  let failed = 0;
  for (let i = 0; i < st.pages.length; i++) {
    const p = st.pages[i], ta = box.querySelector(`[data-tx="${i}"]`), info = box.querySelector(`#rd-c${i}`);
    if (p.text == null) {
      try {
        const src = p.enhance ? X.enhance(p.canvas) : p.canvas;
        const r = await X.ocr(src, (pr, status) => { $('#rd-prog').innerHTML = String(html`<div class="bc-row"><span class="bc-spin"></span> Reading page ${i + 1} of ${st.pages.length}${pr != null ? ` — ${Math.round(pr * 100)}%` : status ? ` — ${status}` : ''}</div>`); });
        if (p.pageNumber == null) p.pageNumber = X.guessPageNumber(r.text);
        p.text = X.stripPageNumber(r.text); p.conf = r.confidence;
      } catch (e) { failed++; p.text = ''; p.conf = 0; info.textContent = 'Could not read — type or paste the text.'; console.error(e); }
    }
    ta.value = p.text; ta.disabled = false;
    ta.oninput = () => { p.text = ta.value; p.edited = true; };
    box.querySelector(`[data-pn="${i}"]`).value = p.pageNumber ?? '';
    if (p.conf != null && p.text) info.textContent = p.conf >= 80 ? `Read clearly (${p.conf}%)` : `Check carefully — the reader was ${p.conf}% sure`;
    const fix = box.querySelector(`[data-fix="${i}"]`);
    if (fix) { fix.hidden = !p.text; fix.onclick = async () => { fix.disabled = true; fix.textContent = 'Fixing…'; try { const r = await ai('ocr_cleanup', { text: p.text }); ta.value = p.text = r.text || p.text; } catch (e) { toast(e.message, 'error'); } fix.textContent = 'Fixed — check it'; }; }
  }
  $('#rd-prog').innerHTML = String(html`<p class="bc-note green">${failed ? `Done, but ${failed} page${failed > 1 ? 's' : ''} couldn't be read. Retake ${failed > 1 ? 'them' : 'it'} or type the text.` : 'Done. Skim each page, fix any mistakes, then save.'}</p>`);
  const saveBtn = $('#rd-save'); saveBtn.disabled = false;
  saveBtn.onclick = async () => {
    const rows = st.pages.filter(p => (p.text || '').trim()).map(p => {
      const pn = p.pageNumber ?? null;
      const existing = pn != null ? S.pages.find(x => x.book_id === st.bookId && x.page_number === pn) : null;
      return { ...(existing ? { id: existing.id } : {}), book_id: st.bookId, chapter_id: st.chapterId || chapterForPage(st.bookId, pn)?.id || null, page_number: pn, body: p.text.trim().slice(0, 60000), ocr_confidence: p.conf ?? null, verified: true, scan_batch: st.batch };
    });
    const nums = rows.map(r => r.page_number).filter(n => n != null);
    if (new Set(nums).size !== nums.length) return toast('Two pages have the same page number — fix one of them.', 'error');
    if (!rows.length) return toast('There’s no text to save yet.', 'error');
    saveBtn.disabled = true; saveBtn.innerHTML = '<span class="bc-spin"></span> Saving…';
    try {
      const saved = await save('pages', rows);
      saved.forEach(r => { r.chars = (r.body || '').length; delete r.body; });
      const maxPage = Math.max(0, ...nums);
      const chId = saved.find(r => r.chapter_id)?.chapter_id || null;
      const bookNow = getBook(st.bookId);
      const done = st; st = null;
      const s = sheet(html`<h2>Saved ${saved.length} page${saved.length > 1 ? 's' : ''}</h2>
        <p>Every note and question made from ${saved.length > 1 ? 'these pages' : 'this page'} will point back to ${nums.length ? `page${nums.length > 1 ? 's' : ''} ${nums.join(', ')}` : 'it'}.</p>
        ${maxPage && maxPage > (bookNow.current_page || 0) ? html`<label class="bc-row" style="gap:10px;margin:12px 0"><input type="checkbox" id="sv-prog" checked style="width:20px;height:20px"> Update my place in the book to page ${maxPage}</label>` : ''}
        <div class="bc-stack" style="margin-top:14px">
          ${chId ? html`<a class="bc-btn brass block" href="#/book/${done.bookId}/chapter/${chId}">${icon('bulb', 18)} Make study materials for ${getChapter(chId)?.title || 'this chapter'}</a>` : ''}
          <a class="bc-btn ghost block" href="#/tutor?book=${done.bookId}${chId ? `&chapter=${chId}` : ''}">${icon('chat', 18)} Ask questions about these pages</a>
          <a class="bc-btn quiet block" href="#/scan?book=${done.bookId}">Scan more pages</a>
        </div>`, { onClose: () => {} });
      s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', s.close));
      const prog = s.el.querySelector('#sv-prog');
      const updateProg = async () => { if (prog?.checked) await save('books', { id: done.bookId, current_page: maxPage, current_chapter_id: chapterForPage(done.bookId, maxPage)?.id || bookNow.current_chapter_id || null }); };
      s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', updateProg, { once: true }));
      if (prog) prog.onchange = updateProg;
      updateProg();
      go(`#/book/${done.bookId}?tab=pages`);
    } catch (e) { toast(e.message, 'error'); saveBtn.disabled = false; saveBtn.textContent = 'Save pages'; }
  };
}
