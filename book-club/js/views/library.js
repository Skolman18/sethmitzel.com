// Knowledge Library: everything you've learned, by subject; the knowledge map; the Question Notebook; the Learning Journal.
import { html, raw, icon, toast, sheet, md, fmtDate, plural, $, $$ } from '../ui.js';
import { ai } from '../api.js';
import { S, save, remove, book as getBook, concept as getConcept, memoryOf, masteryOf, linksOf } from '../store.js';
import { conceptItem, levelBar, LEVEL_COLORS, back, aiReady, withBusy, srcTag } from './common.js';
import { go, onLeave } from '../app.js';

const subjectsOf = c => {
  const s = new Set([...(c.subjects || []), ...(c.book_id ? getBook(c.book_id)?.subjects || [] : []), ...(c.pathway_id ? S.pathways.find(p => p.id === c.pathway_id)?.subjects || [] : [])]);
  return s.size ? [...s] : ['Uncategorized'];
};

export function render(main, _, q) {
  const term = (q.q || '').toLowerCase();
  const subj = q.s || '';
  const all = {};
  for (const c of S.concepts) for (const s of subjectsOf(c)) (all[s] = all[s] || []).push(c);
  let list = S.concepts;
  if (subj) list = all[subj] || [];
  if (term) list = list.filter(c => [c.name, c.definition, c.explanation, ...(c.tags || []), getBook(c.book_id)?.title].join(' ').toLowerCase().includes(term));
  const noteHits = term ? S.notes.filter(n => n.body.toLowerCase().includes(term)).slice(0, 10) : [];
  const crossLinks = S.links.filter(l => { const a = getConcept(l.a), b = getConcept(l.b); return a && b && (a.book_id || a.pathway_id) !== (b.book_id || b.pathway_id); });

  main.innerHTML = String(html`
  <div class="bc-eyebrow">Knowledge Library</div><h1>Everything you've learned</h1>
  <p class="bc-lead">${plural(S.concepts.length, 'concept')} from ${plural(S.books.length, 'book')} and ${plural(S.pathways.length, 'pathway')}${crossLinks.length ? `, with ${plural(crossLinks.length, 'connection')} across sources` : ''}. It grows every time you study.</p>
  <form id="lib-s" class="bc-row" style="flex-wrap:nowrap;margin:18px 0"><input class="bc-input" name="q" value="${q.q || ''}" placeholder="Search concepts, terms, people, notes…" aria-label="Search your library"><button class="bc-btn">${icon('search', 18)}</button></form>
  <div class="bc-chips" style="margin-bottom:18px"><a class="bc-chip ${!subj ? 'on' : ''}" href="#/library">All</a>${Object.keys(all).sort().map(s => html`<a class="bc-chip ${subj === s ? 'on' : ''}" href="#/library?s=${encodeURIComponent(s)}">${s} <span class="bc-muted">${all[s].length}</span></a>`)}</div>
  <div class="bc-split">
    <div class="bc-card">${list.length ? html`${levelBar(list)}<ul class="bc-list" style="margin-top:12px">${list.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => conceptItem(c, { showBook: true }))}</ul>` : html`<p class="bc-muted">${term ? 'Nothing matches that search.' : 'Nothing here yet.'}</p>`}
      ${noteHits.length ? html`<h3 style="margin-top:18px">In your notes</h3><ul class="bc-list">${noteHits.map(n => html`<li><a class="bc-item" href="${n.book_id ? `#/book/${n.book_id}?tab=notes` : '#/journal'}"><span class="grow"><b>${n.body.slice(0, 120)}</b><small>${getBook(n.book_id)?.title || 'Journal'} · ${fmtDate(n.created_at)}</small></span></a></li>`)}</ul>` : ''}</div>
    <div class="bc-stack">
      <a class="bc-card" href="#/library/map" style="text-decoration:none;color:inherit;display:block"><div class="bc-eyebrow">Visual</div><h3>Knowledge map</h3><p class="bc-small bc-muted">See how what you've learned connects. Every line has a stated reason.</p>${mini()}</a>
      ${crossLinks.length ? html`<div class="bc-card"><h3>Connections across sources</h3><ul class="bc-list">${crossLinks.slice(-6).reverse().map(l => { const a = getConcept(l.a), b = getConcept(l.b); return html`<li><a class="bc-item" href="#/concept/${a.id}"><span class="grow"><b>${a.name} ↔ ${b.name}</b><small>${l.why}</small></span></a></li>`; })}</ul></div>` : ''}
      <a class="bc-card flat" href="#/questions" style="text-decoration:none;color:inherit;display:block"><h3>${icon('bulb')} Question Notebook</h3><p class="bc-small bc-muted">${plural(S.notes.filter(n => n.kind === 'question' && !n.resolved).length, 'open question')} to investigate.</p></a>
      <a class="bc-card flat" href="#/journal" style="text-decoration:none;color:inherit;display:block"><h3>${icon('edit')} Learning Journal</h3><p class="bc-small bc-muted">What you learned, what surprised you, what you disagree with.</p></a>
      <div class="bc-card tint"><h3>Read next</h3><p class="bc-small bc-muted">Suggestions based on what you've studied — including at least one from a different perspective.</p><button class="bc-btn ghost small" id="rec">Suggest what to read next</button><div id="rec-out"></div></div>
    </div>
  </div>`);
  $('#lib-s').onsubmit = e => { e.preventDefault(); const v = new FormData(e.target).get('q'); go(`#/library?${new URLSearchParams({ ...(subj ? { s: subj } : {}), ...(v ? { q: v } : {}) })}`); };
  $('#rec').onclick = async e => {
    const btn = e.currentTarget;
    const out = $('#rec-out');
    if (!await aiReady(out)) return;
    const r = await withBusy(btn, 'Thinking…', () => ai('recommend', { studied: [...S.books.map(b => ({ title: b.title, author: (b.authors || [])[0] })), ...S.pathways.map(p => ({ subject: p.title }))] }));
    out.innerHTML = String(html`<ul class="bc-list" style="margin-top:10px">${(r.items || []).map(x => html`<li><div class="bc-item" style="cursor:default"><span class="grow"><b>${x.title}${x.author ? ` — ${x.author}` : ''}</b><small>${x.why}${x.perspective ? ` · ${x.perspective}` : ''}</small></span><a class="bc-btn small ghost" href="#/books/add?q=${encodeURIComponent(x.title + ' ' + (x.author || ''))}">Add</a></div></li>`)}</ul><p class="bc-small bc-muted">AI suggestions — check the details before buying.</p>`);
  };
}

function mini() {
  const n = Math.min(S.concepts.length, 18);
  if (!n) return '';
  const pts = Array.from({ length: n }, (_, i) => [50 + 40 * Math.cos(i * 2.4) * (0.4 + (i % 5) / 8), 34 + 26 * Math.sin(i * 2.4) * (0.4 + (i % 4) / 6)]);
  return html`<svg viewBox="0 0 100 68" class="bc-chart" style="margin-top:8px" aria-hidden="true">${pts.slice(1).map((p, i) => i % 2 ? '' : html`<line x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${p[0]}" y2="${p[1]}" stroke="var(--sage)" stroke-width=".4"/>`)}${pts.map((p, i) => html`<circle cx="${p[0]}" cy="${p[1]}" r="${1.6 + (i % 3)}" fill="${raw(LEVEL_COLORS[2 + (i % 6)])}"/>`)}</svg>`;
}

// ---------------- map (force layout on a canvas, tap a node to see it) ----------------
export function map(main) {
  const nodes = S.concepts.map(c => ({ c, x: Math.random() * 800, y: Math.random() * 600, vx: 0, vy: 0, lvl: memoryOf(c.id) ? masteryOf(c).level : 2, src: c.book_id || c.pathway_id || 'none' }));
  const idx = Object.fromEntries(nodes.map((n, i) => [n.c.id, i]));
  const edges = S.links.filter(l => idx[l.a] != null && idx[l.b] != null).map(l => ({ a: idx[l.a], b: idx[l.b], l }));
  // concepts from the same chapter/book attract weakly (dotted), so groups form even before you link things
  const sources = [...new Set(nodes.map(n => n.src))];
  const palette = ['#243B32', '#B59A65', '#5b4330', '#6e8a74', '#8c7444', '#2e3d52', '#7a3e3e'];
  main.innerHTML = String(html`${back('#/library', 'Knowledge Library')}
  <div class="bc-row between" style="margin-top:10px"><div><div class="bc-eyebrow">Knowledge map</div><h1>How your knowledge connects</h1></div></div>
  <p class="bc-muted">Solid lines are connections with a stated reason (yours or AI-suggested). Colors are sources; dot size grows with mastery. Drag to move, tap a dot to open it.</p>
  <div class="bc-chips" style="margin-bottom:12px">${sources.map((s, i) => html`<span class="bc-tag" style="background:transparent;border:1px solid var(--rule)"><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${raw(palette[i % palette.length])}"></i> ${getBook(s)?.title || S.pathways.find(p => p.id === s)?.title || 'Other'}</span>`)}</div>
  ${nodes.length ? html`<canvas class="bc-map" id="map"></canvas><div id="map-info" style="margin-top:14px"></div>` : html`<div class="bc-card bc-empty"><h3>Nothing to map yet</h3><p>Concepts appear here as you study.</p></div>`}`);
  if (!nodes.length) return;
  const cv = $('#map'), ctx = cv.getContext('2d');
  let W, H, dpr, raf, scale = 1, ox = 0, oy = 0;
  const size = () => { dpr = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size(); addEventListener('resize', size);
  nodes.forEach(n => { n.x = W / 2 + (Math.random() - .5) * W * .6; n.y = H / 2 + (Math.random() - .5) * H * .6; });
  let alpha = 1, drag = null, sel = null;
  const css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
  const step = () => {
    if (alpha > 0.01) {
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j]; let dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + 0.01;
        const f = 5200 / d2; const d = Math.sqrt(d2); dx /= d; dy /= d;
        a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f;
        if (a.src === b.src && d > 160) { const g = (d - 160) * 0.0008; a.vx += dx * g; a.vy += dy * g; b.vx -= dx * g; b.vy -= dy * g; }
      }
      for (const e of edges) { const a = nodes[e.a], b = nodes[e.b]; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; const f = (d - 90) * 0.02; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; }
      for (const n of nodes) { n.vx += (W / 2 - n.x) * 0.0012; n.vy += (H / 2 - n.y) * 0.0016; if (n !== drag) { n.x += n.vx * alpha; n.y += n.vy * alpha; } n.vx *= 0.6; n.vy *= 0.6; n.x = Math.max(14, Math.min(W - 14, n.x)); n.y = Math.max(14, Math.min(H - 14, n.y)); }
      alpha *= 0.985;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1.4;
    for (const e of edges) { const a = nodes[e.a], b = nodes[e.b]; ctx.strokeStyle = (sel && (a === sel || b === sel)) ? css('--brass') : css('--sage'); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.font = '600 12px Instrument Sans, sans-serif'; ctx.textAlign = 'center';
    for (const n of nodes) {
      const r = 4 + n.lvl * 1.3;
      ctx.fillStyle = palette[sources.indexOf(n.src) % palette.length]; ctx.globalAlpha = n.lvl <= 2 ? 0.55 : 1;
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      if (n === sel) { ctx.strokeStyle = css('--brass'); ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1.4; }
      if (nodes.length < 40 || n === sel || n.lvl >= 5 || edges.some(e => nodes[e.a] === n || nodes[e.b] === n)) { ctx.fillStyle = css('--ink2'); ctx.fillText(n.c.name.length > 26 ? n.c.name.slice(0, 24) + '…' : n.c.name, n.x, n.y + r + 13); }
    }
    raf = requestAnimationFrame(step);
  };
  step();
  onLeave(() => { cancelAnimationFrame(raf); removeEventListener('resize', size); });
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const hit = (x, y) => nodes.find(n => Math.hypot(n.x - x, n.y - y) < 4 + n.lvl * 1.3 + 8);
  let moved = false;
  cv.addEventListener('pointerdown', e => { const [x, y] = at(e); drag = hit(x, y); moved = false; if (drag) cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const [x, y] = at(e); drag.x = x; drag.y = y; moved = true; alpha = Math.max(alpha, 0.3); });
  cv.addEventListener('pointerup', () => {
    if (drag && !moved) {
      sel = drag; const c = drag.c, ls = linksOf(c.id);
      $('#map-info').innerHTML = String(html`<div class="bc-card"><div class="bc-row between"><h3>${c.name}</h3><a class="bc-btn small" href="#/concept/${c.id}">Open</a></div><p class="bc-small bc-muted">${getBook(c.book_id)?.title || ''} · ${masteryOf(c).label}</p><p class="bc-read bc-small">${c.definition || ''}</p>
        ${ls.length ? html`<ul class="bc-ml bc-small">${ls.map(l => { const o = getConcept(l.a === c.id ? l.b : l.a); return html`<li><b>${o?.name}</b> — ${l.why}</li>`; })}</ul>` : html`<p class="bc-small bc-muted">No connections yet.</p>`}</div>`);
    }
    drag = null;
  });
}

// ---------------- question notebook ----------------
export function questions(main) {
  const qs = S.notes.filter(n => n.kind === 'question').sort((a, b) => a.resolved - b.resolved || Date.parse(b.created_at) - Date.parse(a.created_at));
  main.innerHTML = String(html`${back('#/library', 'Knowledge Library')}
  <div class="bc-eyebrow" style="margin-top:10px">Question Notebook</div><h1>Questions worth chasing</h1>
  <p class="bc-lead">Save the questions you run into while reading — then come back and investigate them.</p>
  <div class="bc-card"><form id="qn" class="bc-stack"><textarea class="bc-input" name="body" placeholder="e.g. Why did the American colonies originally oppose this particular tax?" style="min-height:80px"></textarea>
    <div class="bc-row between"><select class="bc-input" name="book" style="width:auto;min-height:40px"><option value="">Not tied to a book</option>${S.books.map(b => html`<option value="${b.id}">${b.title}</option>`)}</select><button class="bc-btn">Save question</button></div></form></div>
  <div class="bc-card"><ul class="bc-list">${qs.map(n => html`<li><div class="bc-item" style="cursor:default;align-items:flex-start;${n.resolved ? 'opacity:.6' : ''}"><span class="grow"><b>${n.body}</b><small>${getBook(n.book_id)?.title || ''} · ${fmtDate(n.created_at)}${n.resolved ? ' · answered' : ''}</small></span>
    <span class="bc-row" style="gap:4px"><a class="bc-btn small ghost" href="#/learn?research=${encodeURIComponent(n.body)}">Investigate</a><button class="bc-btn small quiet" data-res="${n.id}">${n.resolved ? 'Reopen' : 'Answered'}</button><button class="bc-btn small quiet" data-del="${n.id}" aria-label="Delete">${icon('trash', 14)}</button></span></div></li>`)}</ul>
    ${!qs.length ? html`<p class="bc-muted">No questions yet.</p>` : ''}</div>`);
  $('#qn').onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (!f.body.trim()) return; await save('notes', { kind: 'question', body: f.body.trim(), book_id: f.book || null }); questions(main); };
  $$('[data-res]').forEach(b => b.onclick = async () => { const n = S.notes.find(x => x.id === b.dataset.res); await save('notes', { id: n.id, resolved: !n.resolved }); questions(main); });
  $$('[data-del]').forEach(b => b.onclick = async () => { await remove('notes', b.dataset.del); questions(main); });
}

// ---------------- journal ----------------
const PROMPTS = ['What I learned today', 'What surprised me', 'What confused me', 'What I disagree with', 'What I want to investigate', 'How I might use this'];
export function journal(main) {
  const js = S.notes.filter(n => n.kind === 'journal').sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  main.innerHTML = String(html`${back('#/library', 'Knowledge Library')}
  <div class="bc-eyebrow" style="margin-top:10px">Learning Journal</div><h1>Write it down</h1>
  <div class="bc-card"><div class="bc-chips" style="margin-bottom:10px">${PROMPTS.map(p => html`<button class="bc-chip" data-p="${p}">${p}</button>`)}</div>
    <form id="jn" class="bc-stack"><textarea class="bc-input" name="body" style="min-height:140px" placeholder="Pick a prompt or just write."></textarea><div class="bc-row end"><button class="bc-btn">Save entry</button></div></form></div>
  ${js.map(n => html`<div class="bc-card flat"><div class="bc-row between"><small class="bc-muted">${fmtDate(n.created_at)}</small><button class="bc-btn quiet small" data-del="${n.id}" aria-label="Delete">${icon('trash', 14)}</button></div><div class="bc-read">${md(n.body)}</div></div>`)}`);
  $$('[data-p]').forEach(b => b.onclick = () => { const ta = $('#jn textarea'); ta.value += (ta.value ? '\n\n' : '') + `**${b.dataset.p}:** `; ta.focus(); });
  $('#jn').onsubmit = async e => { e.preventDefault(); const v = new FormData(e.target).get('body').trim(); if (!v) return; await save('notes', { kind: 'journal', body: v }); journal(main); };
  $$('[data-del]').forEach(b => b.onclick = async () => { await remove('notes', b.dataset.del); journal(main); });
}
