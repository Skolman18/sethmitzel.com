// Scan pages: capture → tidy up (crop, rotate, order) → read the text → check it → save with page numbers.
import { html, raw, icon, toast, sheet, confirmBox, $, $$ } from '../ui.js';
import { ai, db } from '../api.js';
import { S, studyBooks, save, book as getBook, chapter as getChapter, chaptersOf, chapterForPage } from '../store.js';
import { back, loading, aiState } from './common.js';
import { go, onLeave } from '../app.js';
import * as X from '../scan.js';

let st = null;   // current scan session (kept while you move between steps)

export async function render(main, _, q) {
  if (!st || (q.book && st.bookId !== q.book)) st = { bookId: q.book || studyBooks().find(b => b.status === 'reading')?.id || studyBooks()[0]?.id || '', chapterId: q.chapter || '', startPage: '', pages: [], step: 'capture', batch: crypto.randomUUID() };
  if (q.chapter) st.chapterId = q.chapter;
  if (q.page && !st.pages.length) st.startPage = q.page;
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
          <label class="bc-field"><span>Book</span><select id="sc-book">${studyBooks().length ? '' : html`<option value="">— add a book first —</option>`}${studyBooks().map(b => html`<option value="${b.id}" ${b.id === st.bookId ? raw('selected') : ''}>${b.title}</option>`)}</select></label>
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
        <div id="sc-issues"></div>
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
      <div class="bc-row"><button class="bc-btn quiet small" data-up="${i}" aria-label="Move page ${i + 1} earlier">↑</button><button class="bc-btn quiet small" data-rot="${i}" aria-label="Rotate page ${i + 1}">⟳</button><button class="bc-btn quiet small" data-down="${i}" aria-label="Move page ${i + 1} later">↓</button><button class="bc-btn quiet small" data-split="${i}" aria-label="Split page ${i + 1} into two pages" title="Two pages in one photo? Split it">⇹</button><button class="bc-btn quiet small" data-del="${i}" aria-label="Delete page ${i + 1}">${icon('trash', 14)}</button></div></div>`)}`);
    const nums = st.pages.map((p, i) => p.pageNumber ?? (start != null ? start + i : null));
    const issues = X.orderIssues(nums);
    $('#sc-issues').innerHTML = issues.length ? String(html`<div class="bc-note bc-small" role="status">${issues.slice(0, 5).map(x => html`<div>${x.msg}</div>`)}</div>`) : '';
    $$('[data-pn]').forEach(x => x.onchange = () => { st.pages[+x.dataset.pn].pageNumber = x.value === '' ? null : +x.value; });
    $$('[data-up]').forEach(x => x.onclick = () => { const i = +x.dataset.up; if (i > 0) { [st.pages[i - 1], st.pages[i]] = [st.pages[i], st.pages[i - 1]]; thumbs(); } });
    $$('[data-down]').forEach(x => x.onclick = () => { const i = +x.dataset.down; if (i < st.pages.length - 1) { [st.pages[i + 1], st.pages[i]] = [st.pages[i], st.pages[i + 1]]; thumbs(); } });
    $$('[data-del]').forEach(x => x.onclick = () => { st.pages.splice(+x.dataset.del, 1); thumbs(); });
    $$('[data-rot]').forEach(x => x.onclick = () => { const p = st.pages[+x.dataset.rot]; p.rot = (p.rot + 90) % 360; refreshPage(p); thumbs(); });
    $$('[data-crop]').forEach(x => x.onclick = () => cropSheet(st.pages[+x.dataset.crop], thumbs));
    $$('[data-split]').forEach(x => x.onclick = () => {
      const i = +x.dataset.split, p = st.pages[i];
      if (st.pages.length >= X.MAX_PAGES) return toast(`That's the ${X.MAX_PAGES}-page limit for one batch.`, 'error');
      const r = X.splitSpread(p.canvas);
      const mk = c => { const n = { orig: c, rot: 0, tilt: 0, quad: null, adj: { ...p.adj }, pageNumber: null }; refreshPage(n); return n; };
      st.pages.splice(i, 1, mk(r.pages[0]), mk(r.pages[1]));
      toast(r.found ? 'Split at the gutter. Check both halves.' : 'No clear gutter found, so it was split down the middle. Check both halves.');
      thumbs();
    });
  };
  thumbs();

  const addCanvas = c => {
    if (st.pages.length >= X.MAX_PAGES) { toast(`That's ${X.MAX_PAGES} pages — read these first, then scan more.`, 'error'); return false; }
    const box = X.detectPage(c);
    const p = { orig: c, rot: 0, tilt: 0, quad: box ? X.quadFromBox(box) : null, adj: { brightness: 0, contrast: 0 }, pageNumber: null };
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
    st.pages.forEach((p, i) => { if (p.pageNumber == null && start != null) p.pageNumber = start + i; const e = $('#sc-enh').checked; if (p.text != null && p.enhance !== e && !p.edited) p.text = null; p.enhance = e; });
    endCam(); st.step = 'read'; render(main, [], {});
  };
}

function refreshPage(p) {
  let c = X.rotate(p.orig, p.rot);
  if (p.tilt) c = X.straighten(c, p.tilt);
  if (p.quad) c = X.warp(c, p.quad);
  if (p.adj?.brightness || p.adj?.contrast) c = X.adjust(c, p.adj);
  p.canvas = c;
  const t = X.toCanvas(c, 420);
  p.thumb = t.toDataURL('image/jpeg', 0.75);
  p.text = null;
}

// Drag each corner onto the page's corner: works for straight-on photos (a rectangle) and angled ones (perspective).
function cropSheet(p, done) {
  const full = X.straighten(X.rotate(p.orig, p.rot), p.tilt || 0);
  let quad = (p.quad || X.quadFromBox({ x: 0.03, y: 0.03, w: 0.94, h: 0.94 })).map(pt => [...pt]);
  const adj = { brightness: 0, contrast: 0, ...(p.adj || {}) };
  const s = sheet(html`<h2>Crop, flatten and adjust</h2>
    <p class="bc-small bc-muted">Drag each corner onto a corner of the page. If the photo was taken at an angle, the page is flattened.</p>
    <div class="bc-cropper" id="cr"><img src="${X.toCanvas(full, 1200).toDataURL('image/jpeg', 0.8)}" alt="The photo to crop">
      <svg class="bc-quad" aria-hidden="true"><polygon></polygon></svg>
      ${[0, 1, 2, 3].map(k => html`<button class="bc-corner" data-k="${k}" aria-label="${['Top-left', 'Top-right', 'Bottom-right', 'Bottom-left'][k]} corner — use arrow keys to move"></button>`)}</div>
    <div class="bc-grid two" style="gap:0 14px;margin-top:12px">
      <label class="bc-field"><span>Straighten</span><input type="range" min="-10" max="10" step="0.5" value="${p.tilt || 0}" id="cr-tilt"></label>
      <label class="bc-field"><span>Brightness</span><input type="range" min="-60" max="60" step="5" value="${adj.brightness}" id="cr-bri"></label>
      <label class="bc-field"><span>Contrast</span><input type="range" min="-40" max="80" step="5" value="${adj.contrast}" id="cr-con"></label>
    </div>
    <div class="bc-row between"><div class="bc-row"><button class="bc-btn ghost small" id="cr-auto">Find page edges</button><button class="bc-btn quiet small" id="cr-all">Whole photo</button></div><button class="bc-btn" id="cr-ok">Done</button></div>`, { wide: true });
  const wrap = s.el.querySelector('#cr'), img = wrap.querySelector('img'), poly = wrap.querySelector('polygon'), svg = wrap.querySelector('svg');
  const corners = [...wrap.querySelectorAll('.bc-corner')];
  const place = () => {
    const r = img.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    const ox = r.left - w.left, oy = r.top - w.top;
    Object.assign(svg.style, { left: ox + 'px', top: oy + 'px', width: r.width + 'px', height: r.height + 'px' });
    poly.setAttribute('points', quad.map(([x, y]) => `${x * r.width},${y * r.height}`).join(' '));
    corners.forEach((c, k) => Object.assign(c.style, { left: ox + quad[k][0] * r.width + 'px', top: oy + quad[k][1] * r.height + 'px' }));
    img.style.filter = `brightness(${1 + adj.brightness / 100}) contrast(${1 + adj.contrast / 100})`;
  };
  img.onload = place; if (img.complete) place();
  const cl = v => Math.max(0, Math.min(1, v));
  let drag = null;
  corners.forEach(c => {
    c.addEventListener('pointerdown', e => { drag = { k: +c.dataset.k }; c.setPointerCapture(e.pointerId); e.preventDefault(); });
    c.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-.01, 0], ArrowRight: [.01, 0], ArrowUp: [0, -.01], ArrowDown: [0, .01] }[e.key];
      if (!d) return; e.preventDefault(); const k = +c.dataset.k; quad[k] = [cl(quad[k][0] + d[0]), cl(quad[k][1] + d[1])]; place();
    });
  });
  wrap.addEventListener('pointermove', e => {
    if (!drag) return; const r = img.getBoundingClientRect();
    quad[drag.k] = [cl((e.clientX - r.left) / r.width), cl((e.clientY - r.top) / r.height)]; place();
  });
  wrap.addEventListener('pointerup', () => { drag = null; });
  s.el.querySelector('#cr-tilt').onchange = e => { p.tilt = +e.target.value; p.quad = quad; p.adj = adj; s.close(); cropSheet(p, done); };
  s.el.querySelector('#cr-bri').oninput = e => { adj.brightness = +e.target.value; place(); };
  s.el.querySelector('#cr-con').oninput = e => { adj.contrast = +e.target.value; place(); };
  s.el.querySelector('#cr-auto').onclick = () => { const d = X.detectPage(full); if (d) { quad = X.quadFromBox(d); place(); } else toast('No clear page edge found — drag the corners instead.'); };
  s.el.querySelector('#cr-all').onclick = () => { quad = X.quadFromBox({ x: 0, y: 0, w: 1, h: 1 }); place(); };
  s.el.querySelector('#cr-ok').onclick = () => {
    const whole = X.isRect(quad) && quad[0][0] < .01 && quad[0][1] < .01 && quad[2][0] > .99 && quad[2][1] > .99;
    p.quad = whole ? null : quad.map(pt => [...pt]); p.adj = { ...adj };
    refreshPage(p); s.close(); done();
  };
}

async function read(main) {
  const b = getBook(st.bookId);
  main.innerHTML = String(html`
  <button class="bc-btn quiet small" id="rd-back">${icon('back', 16)} Back to photos</button>
  <div class="bc-eyebrow" style="margin-top:12px">${b.title}</div><h1>Check the text</h1>
  <p class="bc-lead">Fix anything the reader got wrong, then tick <b>“I've checked this page”</b>. Only checked pages count as confirmed — page citations and quotations are verified against them.</p>
  <div class="bc-card"><div id="rd-prog" aria-live="polite">${loading('Getting the reader ready (first time takes a moment)…')}</div><div id="rd-dups"></div><div id="rd-pages"></div>
    <div class="bc-row between" style="margin-top:16px"><span class="bc-small bc-muted" id="rd-count"></span><button class="bc-btn big" id="rd-save" disabled>Save pages</button></div></div>`);
  $('#rd-back').onclick = () => { st.step = 'capture'; render(main, [], {}); };
  const box = $('#rd-pages');
  box.innerHTML = String(html`${st.pages.map((p, i) => html`<div class="bc-pagetext" id="rd-p${i}"><img src="${p.thumb}" alt="Photo of page ${i + 1}">
    <div><div class="bc-row between"><label class="bc-row bc-small" style="gap:8px">Page <input class="bc-input" type="number" style="width:96px;min-height:36px" data-pn="${i}" value="${p.pageNumber ?? ''}"></label><span class="bc-small bc-muted" id="rd-c${i}">waiting…</span></div>
    <label class="bc-sr" for="rd-tx${i}">Text of page ${i + 1}</label>
    <textarea class="bc-input" id="rd-tx${i}" data-tx="${i}" style="margin-top:8px" placeholder="Reading…" disabled></textarea>
    <div class="bc-row between" style="margin-top:6px">
      <label class="bc-row bc-small" style="gap:8px"><input type="checkbox" data-ok="${i}" style="width:20px;height:20px" ${p.checked ? raw('checked') : ''}> I've checked this page</label>
      <span class="bc-row"><button class="bc-btn quiet small" data-again="${i}">Read again</button>${aiState.ready ? html`<button class="bc-btn quiet small" data-fix="${i}" hidden>Fix reading errors (AI)</button>` : ''}</span></div></div></div>`)}`);
  const count = () => { const n = st.pages.filter(p => (p.text || '').trim()).length, k = st.pages.filter(p => p.checked && (p.text || '').trim()).length; $('#rd-count').textContent = `${k} of ${n} checked`; $('#rd-save').textContent = n ? `Save ${n} page${n > 1 ? 's' : ''}` : 'Save pages'; };
  $$('[data-pn]').forEach(x => x.onchange = () => { st.pages[+x.dataset.pn].pageNumber = x.value === '' ? null : +x.value; dupCheck(); });
  $$('[data-ok]').forEach(x => x.onchange = () => { st.pages[+x.dataset.ok].checked = x.checked; count(); });

  let saved = [];
  try { saved = await db.pageText(st.bookId); } catch { /* duplicate check against saved pages is skipped */ }
  const dupCheck = () => {
    const d = X.findDuplicates(st.pages.map(p => ({ text: p.text, pageNumber: p.pageNumber })), saved);
    $('#rd-dups').innerHTML = d.length ? String(html`<div class="bc-note bc-small" role="status"><b>Possible duplicates.</b> ${d.map(x => html`<div>Page photo ${x.i + 1} looks like ${x.with === 'batch' ? `photo ${x.other + 1} in this batch` : `page ${x.page ?? '(no number)'} you already saved`} (${Math.round(x.score * 100)}% the same text). Delete one, or fix the page number if it's a rescan.</div>`)}</div>`) : '';
  };

  const readOne = async i => {
    const p = st.pages[i], ta = box.querySelector(`[data-tx="${i}"]`), info = box.querySelector(`#rd-c${i}`);
    ta.disabled = true;
    try {
      const src = p.enhance ? X.enhance(p.canvas) : p.canvas;
      const r = await X.ocr(src, (pr, status) => { $('#rd-prog').innerHTML = String(html`<div class="bc-row"><span class="bc-spin"></span> Reading page ${i + 1} of ${st.pages.length}${pr != null ? ` — ${Math.round(pr * 100)}%` : status ? ` — ${status}` : ''}</div>`); });
      if (p.pageNumber == null) p.pageNumber = X.guessPageNumber(r.text);
      p.text = X.stripPageNumber(r.text); p.conf = r.confidence; p.err = null; p.checked = false; p.edited = false;
    } catch (e) { p.text = p.text || ''; p.conf = null; p.err = e.message || 'unknown error'; console.error(e); }
    ta.value = p.text; ta.disabled = false;
    ta.oninput = () => { p.text = ta.value; p.edited = true; count(); };
    box.querySelector(`[data-pn="${i}"]`).value = p.pageNumber ?? '';
    box.querySelector(`[data-ok="${i}"]`).checked = !!p.checked;
    info.textContent = p.err ? 'Could not read this photo — try “Read again”, retake it, or type the text.' : p.text ? X.confidenceNote(p.conf) : 'No text found — retake the photo or type it.';
    const fix = box.querySelector(`[data-fix="${i}"]`);
    if (fix) { fix.hidden = !p.text; fix.onclick = async () => { fix.disabled = true; fix.textContent = 'Fixing…'; try { const r = await ai('ocr_cleanup', { text: p.text }); ta.value = p.text = r.text || p.text; p.edited = true; fix.textContent = 'Fixed — check it'; } catch (e) { toast(e.message, 'error'); fix.textContent = 'Fix reading errors (AI)'; } fix.disabled = false; }; }
  };
  for (let i = 0; i < st.pages.length; i++) {
    const p = st.pages[i];
    if (p.text == null) await readOne(i);
    else { const ta = box.querySelector(`[data-tx="${i}"]`); ta.value = p.text; ta.disabled = false; ta.oninput = () => { p.text = ta.value; p.edited = true; count(); }; box.querySelector(`#rd-c${i}`).textContent = X.confidenceNote(p.conf); }
  }
  $$('[data-again]').forEach(x => x.onclick = async () => { x.disabled = true; await readOne(+x.dataset.again); x.disabled = false; dupCheck(); count(); $('#rd-prog').innerHTML = ''; });
  const failed = st.pages.filter(p => p.err).length;
  $('#rd-prog').innerHTML = String(html`<p class="bc-note green">${failed ? `Done, but ${failed} page${failed > 1 ? 's' : ''} couldn't be read. Use “Read again”, retake ${failed > 1 ? 'them' : 'it'}, or type the text.` : 'Done. Read each page against the book, fix any mistakes, and tick it when it matches.'}</p>`);
  dupCheck(); count();
  const saveBtn = $('#rd-save'); saveBtn.disabled = false;
  saveBtn.onclick = async () => {
    const keep = st.pages.filter(p => (p.text || '').trim());
    const rows = keep.map(p => {
      const pn = p.pageNumber ?? null;
      const existing = pn != null ? S.pages.find(x => x.book_id === st.bookId && x.page_number === pn) : null;
      return { ...(existing ? { id: existing.id } : {}), book_id: st.bookId, chapter_id: st.chapterId || chapterForPage(st.bookId, pn)?.id || null, page_number: pn, body: p.text.trim().slice(0, 60000), ocr_confidence: p.conf ?? null, verified: !!p.checked, scan_batch: st.batch };
    });
    const nums = rows.map(r => r.page_number).filter(n => n != null);
    if (new Set(nums).size !== nums.length) return toast('Two pages have the same page number — fix one of them.', 'error');
    if (!rows.length) return toast('There’s no text to save yet.', 'error');
    const unchecked = rows.filter(r => !r.verified).length;
    if (unchecked && !await confirmBox(`${unchecked} page${unchecked > 1 ? 's aren’t' : ' isn’t'} ticked as checked. ${unchecked > 1 ? 'They' : 'It'} will be saved as unconfirmed: you can read ${unchecked > 1 ? 'them' : 'it'}, but nothing will be cited from ${unchecked > 1 ? 'them' : 'it'} until you confirm ${unchecked > 1 ? 'them' : 'it'} on the Pages tab. Save anyway?`, 'Save')) return;
    saveBtn.disabled = true; saveBtn.innerHTML = '<span class="bc-spin"></span> Saving…';
    try {
      const out = await save('pages', rows);
      out.forEach(r => { r.chars = (r.body || '').length; delete r.body; });
      const maxPage = Math.max(0, ...nums);
      const chId = out.find(r => r.chapter_id)?.chapter_id || null;
      const bookNow = getBook(st.bookId);
      const done = st; st = null;
      const s = sheet(html`<h2>Saved ${out.length} page${out.length > 1 ? 's' : ''}</h2>
        <p>Every note and question made from ${out.length > 1 ? 'these pages' : 'this page'} will point back to ${nums.length ? `page${nums.length > 1 ? 's' : ''} ${nums.join(', ')}` : 'it'}.${unchecked ? ` ${unchecked} unconfirmed page${unchecked > 1 ? 's' : ''} won't be used for study materials until you confirm ${unchecked > 1 ? 'them' : 'it'}.` : ''}</p>
        ${maxPage && maxPage > (bookNow.current_page || 0) ? html`<label class="bc-row" style="gap:10px;margin:12px 0"><input type="checkbox" id="sv-prog" checked style="width:20px;height:20px"> Update my place in the book to page ${maxPage}</label>` : ''}
        <div class="bc-stack" style="margin-top:14px">
          ${chId ? html`<a class="bc-btn brass block" href="#/book/${done.bookId}/chapter/${chId}">${icon('bulb', 18)} Make study materials for ${getChapter(chId)?.title || 'this chapter'}</a>` : ''}
          <a class="bc-btn ghost block" href="#/tutor?book=${done.bookId}${chId ? `&chapter=${chId}` : ''}">${icon('chat', 18)} Ask questions about these pages</a>
          <a class="bc-btn quiet block" href="#/scan?book=${done.bookId}">Scan more pages</a>
        </div>`, { onClose: () => {} });
      s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', s.close));
      const prog = s.el.querySelector('#sv-prog');
      const updateProg = async () => { if (prog?.checked) await save('books', { id: done.bookId, current_page: maxPage, current_chapter_id: chapterForPage(done.bookId, maxPage)?.id || bookNow.current_chapter_id || null }).catch(e => toast(e.message, 'error')); };
      s.el.querySelectorAll('a').forEach(a => a.addEventListener('click', updateProg, { once: true }));
      if (prog) prog.onchange = updateProg;
      updateProg();
      go(`#/book/${done.bookId}?tab=pages`);
    } catch (e) { toast(`Not saved: ${e.message} Your text is still here — try again.`, 'error'); saveBtn.disabled = false; count(); }
  };
}
