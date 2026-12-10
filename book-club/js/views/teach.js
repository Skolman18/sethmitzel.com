// Teach It Back (with Feynman and Explain-to-a-Beginner modes) and the AI tutor / Socratic / debate chat.
import { html, raw, icon, toast, md, fmtDate, $, $$ } from '../ui.js';
import { ai, db } from '../api.js';
import { S, save, book as getBook, chapter as getChapter, concept as getConcept, conceptsOf, memoryOf, masteryOf, record, learnerContext, logActivity, chaptersOf } from '../store.js';
import { back, loading, aiReady, withBusy, aiState, srcTag, pagesToSource } from './common.js';
import { go, onLeave } from '../app.js';
import { listen, speechSupported } from '../speech.js';

const MODES = {
  teach: ['Teach it back', 'Explain it as if you were teaching someone who has never heard of it.'],
  feynman: ['Feynman technique', 'Explain it in the plainest words you can. Wherever you need jargon or get stuck, that’s a gap — go back to the source, then explain it again.'],
  beginner: ['Explain it to a beginner', 'A curious beginner will keep asking more specific questions until it’s clear whether you can really explain it.'],
};

export async function render(main, _, q) {
  let pool = S.concepts;
  if (q.book) pool = conceptsOf(q.book);
  if (q.chapter) pool = S.concepts.filter(c => c.chapter_id === q.chapter);
  if (q.pathway) pool = S.concepts.filter(c => c.pathway_id === q.pathway);
  const c = q.concept ? getConcept(q.concept) : null;
  if (!c) return pickConcept(main, pool, q);
  const mode = MODES[q.mode] ? q.mode : 'teach';
  if (mode === 'beginner') return tutor(main, [], { concept: c.id, mode: 'beginner' });
  const prev = S.teachbacks.filter(t => t.concept_id === c.id).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const viewing = q.view ? prev.find(t => t.id === q.view) : null;

  main.innerHTML = String(html`${back(`#/concept/${c.id}`, c.name)}
  <div class="bc-study" style="margin-top:12px">
    <div class="bc-eyebrow">${MODES[mode][0]}${prev.length ? ` · attempt ${prev.length + 1}` : ''}</div>
    <h1>${c.name}</h1>
    <div class="bc-chips" style="margin-bottom:16px">${Object.entries(MODES).map(([k, [l]]) => html`<a class="bc-chip ${k === mode ? 'on' : ''}" href="#/teach?concept=${c.id}&mode=${k}">${l}</a>`)}</div>
    <div class="bc-q" id="tb">
      <p class="bc-lead">${MODES[mode][1]}</p>
      <p class="bc-small bc-muted">Judged on substance — accuracy, completeness, how ideas connect, and whether you can apply it — not on polish or vocabulary. Don't look at your notes.</p>
      ${speechSupported() ? html`<button class="bc-mic" id="tb-mic" aria-label="Start speaking">${icon('mic', 38)}</button><p class="bc-small bc-muted" style="text-align:center" id="tb-status">Tap to speak, or type below.</p>` : html`<p class="bc-note bc-small">Voice input isn't available in this browser, so type your explanation.</p>`}
      <textarea class="bc-input" id="tb-text" placeholder="Your explanation…" style="min-height:200px"></textarea>
      <div class="bc-row between" style="margin-top:12px"><span class="bc-small bc-muted" id="tb-words">0 words</span><button class="bc-btn big" id="tb-go">I'm done — how did I do?</button></div>
    </div>
    <div id="tb-out" style="margin-top:18px"></div>
    ${prev.length ? html`<section class="bc-section"><h2>Earlier attempts</h2><div class="bc-card"><ul class="bc-list">${prev.slice().reverse().map(t => html`<li><a class="bc-item" href="#/teach?concept=${c.id}&view=${t.id}"><span class="grow"><b>${fmtDate(t.created_at)} — ${t.score != null ? Math.round(t.score) + '/100' : 'self-checked'}</b><small>${t.transcript.slice(0, 120)}…</small></span></a></li>`)}</ul>
      ${prev.length >= 2 && prev.every(t => t.score != null) ? html`<p class="bc-small">Your scores over time: ${prev.map(t => Math.round(t.score)).join(' → ')}</p>` : ''}</div></section>` : ''}
  </div>`);

  const ta = $('#tb-text');
  const words = () => { $('#tb-words').textContent = `${(ta.value.trim().match(/\S+/g) || []).length} words`; };
  ta.oninput = words;
  let rec = null;
  onLeave(() => rec?.stop());
  $('#tb-mic')?.addEventListener('click', e => {
    const b = e.currentTarget;
    if (rec) { rec.stop(); rec = null; b.classList.remove('live'); $('#tb-status').textContent = 'Stopped. Edit the transcript if needed, then press Done.'; return; }
    const start = ta.value;
    b.classList.add('live'); $('#tb-status').textContent = 'Listening… tap again to stop.';
    rec = listen({ onText: (t, i) => { ta.value = (start ? start + ' ' : '') + t + (i ? ' ' + i : ''); words(); }, onError: err => { toast(err.message, 'error'); b.classList.remove('live'); rec = null; }, onEnd: () => { b.classList.remove('live'); } });
  });
  const t0 = Date.now();
  $('#tb-go').onclick = async e => {
    const goBtn = e.currentTarget;
    rec?.stop(); rec = null; $('#tb-mic')?.classList.remove('live');
    const transcript = ta.value.trim();
    if ((transcript.match(/\S+/g) || []).length < 12) return toast('Give it a real try — at least a few sentences.', 'error');
    const out = $('#tb-out');
    if (aiState.ready) {
      let text = '';
      if (c.book_id) { try { const pages = await db.pageText(c.book_id, c.chapter_id || null); text = pagesToSource(pages).slice(0, 20000); } catch { /* fine */ } }
      try {
        const ev = await withBusy(goBtn, 'Listening closely…', () => ai('teachback', { mode, concept: { name: c.name, definition: c.definition, explanation: c.explanation, why_matters: c.why_matters, example: c.example }, text, transcript, previous: prev.slice(-3).map(t => ({ when: t.created_at, score: t.score, gaps: t.evaluation?.gaps })) }));
        const score = Math.max(0, Math.min(100, +ev.overall || 0));
        const [tb] = await save('teachbacks', { concept_id: c.id, mode, transcript, evaluation: ev, score });
        await record(c.id, { score: score / 100, kind: 'teachback', detail: { teachback: tb.id } });
        logActivity('teachback', (Date.now() - t0) / 60000, { concept: c.name });
        return showEval(out, c, tb, prev);
      } catch { /* fall through to self-check */ }
    }
    selfCheck(out, c, transcript, mode, prev, t0);
  };
  if (viewing) { $('#tb-text').value = viewing.transcript; words(); if (viewing.evaluation?.scores) showEval($('#tb-out'), c, viewing, prev.filter(p => p.id !== viewing.id)); }
}

function pickConcept(main, pool, q) {
  const list = pool.slice().sort((a, b) => (memoryOf(a.id) ? masteryOf(a).level : 2) - (memoryOf(b.id) ? masteryOf(b).level : 2));
  main.innerHTML = String(html`<div class="bc-eyebrow">Teach It Back</div><h1>Explain it in your own words</h1>
  <p class="bc-lead">The quickest way to find out whether you understand something is to explain it. Pick a concept — the ones you know least are first.</p>
  <div class="bc-card">${list.length ? html`<ul class="bc-list">${list.slice(0, 60).map(c => html`<li><a class="bc-item" href="#/teach?concept=${c.id}${q.mode ? `&mode=${q.mode}` : ''}"><span class="grow"><b>${c.name}</b><small>${getBook(c.book_id)?.title || ''}${c.chapter_id ? ` · ${getChapter(c.chapter_id)?.label || ''}` : ''}</small></span><span class="bc-tag lvl">${memoryOf(c.id) ? masteryOf(c).label : 'New'}</span></a></li>`)}</ul>`
    : html`<p class="bc-muted">No concepts yet. Add a book and its concepts first.</p>`}</div>`);
}

function showEval(out, c, tb, prev) {
  const ev = tb.evaluation || {};
  const last = prev.filter(p => p.score != null).slice(-1)[0];
  const sec = (cls, title, arr) => arr?.length ? html`<section class="${cls}"><h4>${title}</h4><ul class="bc-ml">${arr.map(x => html`<li>${x}</li>`)}</ul></section>` : '';
  out.innerHTML = String(html`<div class="bc-card">
    <div class="bc-row between"><div><div class="bc-eyebrow">Your explanation</div><h2 style="margin:0">${Math.round(tb.score)}/100${last ? html` <span class="bc-small bc-muted">(${tb.score >= last.score ? '+' : ''}${Math.round(tb.score - last.score)} since last time)</span>` : ''}</h2></div><span class="bc-tag src-ai">AI evaluation</span></div>
    ${ev.encouragement ? html`<p style="margin-top:8px">${ev.encouragement}</p>` : ''}
    <div class="bc-scores" style="margin:14px 0">${Object.entries(ev.scores || {}).map(([k, v]) => html`<div class="bc-score"><small>${k.replace('_', ' ')}</small><div class="pips">${[1, 2, 3, 4].map(i => html`<i class="${i <= v ? 'on' : ''}"></i>`)}</div></div>`)}</div>
    <div class="bc-fb">
      ${sec('ok', 'What you understood correctly', ev.understood)}
      ${sec('mid', 'What you partly understand', ev.partial)}
      ${sec('bad', 'What you misunderstood', ev.misunderstood)}
      ${sec('mid', 'What you missed', ev.missed)}
      ${sec('bad', 'Your knowledge gaps', ev.gaps)}
      ${ev.jargon?.length ? html`<section class="mid"><h4>Words you leaned on</h4><p class="bc-small">${ev.jargon.join(', ')} — can you say these more simply?</p></section>` : ''}
      ${ev.next_challenge ? html`<section class="next"><h4>Your next challenge</h4><p style="margin:0;font:600 1.2rem/1.35 var(--head)">${ev.next_challenge}</p></section>` : ''}
    </div>
    <div class="bc-row" style="margin-top:16px"><a class="bc-btn" href="#/teach?concept=${c.id}&mode=${tb.mode}">Try again</a><a class="bc-btn ghost" href="#/tutor?concept=${c.id}&mode=socratic&seed=${encodeURIComponent(ev.next_challenge || '')}">Answer the challenge with the tutor</a><a class="bc-btn quiet" href="#/concept/${c.id}">Back to the concept</a></div>
  </div>`);
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Without AI: compare against the concept's own card, check off what you covered.
function selfCheck(out, c, transcript, mode, prev, t0) {
  const parts = [['definition', 'What it is'], ['explanation', 'How it works, in plain words'], ['why_matters', 'Why it matters'], ['example', 'An example']].filter(([k]) => c[k]);
  const marks = {};
  out.innerHTML = String(html`<div class="bc-card"><div class="bc-eyebrow">Check your explanation</div>
    ${!aiState.ready ? html`<p class="bc-small bc-muted">AI feedback isn't switched on, so compare it yourself. Be strict — this is for you.</p>` : html`<p class="bc-small bc-muted">AI feedback didn't come back, so compare it yourself this time.</p>`}
    <ul class="bc-rubric">${parts.map(([k, l], i) => html`<li><span><b>${l}</b><br><span class="bc-read bc-small">${c[k]}</span></span><span class="bc-mark" data-k="${i}"><button data-m="full">Covered</button><button data-m="partial">Partly</button><button data-m="none">Missed</button></span></li>`)}</ul>
    <label class="bc-field"><span>What was hardest to explain? (that's your gap)</span><input id="sc-gap" class="bc-input"></label>
    <div class="bc-row end"><button class="bc-btn" id="sc-save">Save attempt</button></div></div>`);
  out.querySelectorAll('.bc-mark').forEach(row => row.querySelectorAll('button').forEach(b => b.onclick = () => { marks[row.dataset.k] = b.dataset.m; row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }));
  out.querySelector('#sc-save').onclick = async () => {
    if (Object.keys(marks).length < parts.length) return toast('Mark each part first.', 'error');
    const score = Math.round(parts.reduce((a, _, i) => a + ({ full: 1, partial: .5, none: 0 }[marks[i]]), 0) / parts.length * 100);
    const gap = out.querySelector('#sc-gap').value.trim();
    await save('teachbacks', { concept_id: c.id, mode, transcript, evaluation: { self: true, marks, gaps: gap ? [gap] : [] }, score });
    await record(c.id, { score: score / 100, kind: 'teachback', detail: { self: true } });
    logActivity('teachback', (Date.now() - t0) / 60000, { concept: c.name });
    toast('Saved. Try again in a few days and compare.');
    go(`#/concept/${c.id}`);
  };
}

// ---------------- tutor / Socratic / debate / beginner ----------------
const STYLES = [['normal', 'Normal'], ['new to the subject', 'I’m completely new'], ['plain English', 'Plain English'], ['more advanced', 'More advanced'], ['real-world example', 'Real-world example'], ['compare with something I know', 'Compare with something I know'], ['why it matters', 'Why it matters'], ['step by step', 'Step by step'], ['an analogy', 'Give me an analogy'], ['what the author is actually arguing', 'What the author is really arguing']];

export async function tutor(main, _, q) {
  const b = q.book ? getBook(q.book) : null;
  const c = q.concept ? getConcept(q.concept) : null;
  const ch = q.chapter ? getChapter(q.chapter) : c?.chapter_id ? getChapter(c.chapter_id) : null;
  const bookObj = b || (c?.book_id ? getBook(c.book_id) : null);
  const other = q.compare ? getBook(q.compare) : null;
  const mode = ['tutor', 'socratic', 'debate', 'beginner'].includes(q.mode) ? q.mode : 'tutor';
  const titles = { tutor: 'Your tutor', socratic: 'Socratic conversation', debate: 'The Debate Room', beginner: 'Explain it to a beginner' };
  const scopeName = other ? `${bookObj.title} vs. ${other.title}` : c ? c.name : ch ? ch.title : bookObj ? bookObj.title : 'Anything you’re learning';

  main.innerHTML = String(html`${back(c ? `#/concept/${c.id}` : bookObj ? `#/book/${bookObj.id}` : '#/study', c ? c.name : bookObj ? bookObj.title : 'Study')}
  <div class="bc-study" style="margin-top:12px"><div class="bc-eyebrow">${titles[mode]}</div><h1>${scopeName}</h1>
  <div class="bc-chips" style="margin-bottom:10px">${Object.entries(titles).map(([k, l]) => html`<a class="bc-chip ${k === mode ? 'on' : ''}" href="#/tutor?${new URLSearchParams({ ...q, mode: k })}">${l}</a>`)}</div>
  <div id="tu-box"></div></div>`);
  if (!await aiReady($('#tu-box'))) return;

  // context: scanned pages + concepts so answers are grounded
  let text = '';
  try {
    if (bookObj) text = pagesToSource(await db.pageText(bookObj.id, ch?.id || null));
    if (other) text = `BOOK A — ${bookObj.title}:\n${text.slice(0, 18000)}\n\nBOOK B — ${other.title}:\n${pagesToSource(await db.pageText(other.id)).slice(0, 18000)}`;
  } catch { /* fine */ }
  const cs = (c ? [c] : bookObj ? conceptsOf(bookObj.id).concat(other ? conceptsOf(other.id) : []) : S.concepts).slice(0, 60).map(x => ({ name: x.name, definition: x.definition, page: x.page_ref, book: getBook(x.book_id)?.title, source: x.source_kind }));

  const key = `bc-chat:${mode}:${q.concept || ''}:${q.book || ''}:${q.chapter || ''}:${q.compare || ''}`;
  let conv = null;
  try { const list = await db.list('conversations', { mode, ...(bookObj ? { book_id: bookObj.id } : {}), ...(c ? { concept_id: c.id } : {}) }); conv = list.find(x => x.title === key) || null; } catch { /* new */ }
  const msgs = conv?.messages || [];
  const opener = {
    tutor: c ? `What would you like to understand about “${c.name}”? Pick an explanation style below or ask anything.` : bookObj ? `Ask me anything about ${bookObj.title}. I'll answer from the pages you've scanned and tell you when I'm going beyond them.` : 'What are you trying to understand?',
    socratic: q.seed ? decodeURIComponent(q.seed) : `Let's think it through together. In one or two sentences: what do you think ${c ? `“${c.name}”` : 'the main idea here'} really means?`,
    debate: other ? `Let's compare. Which author do you find more convincing so far — and on what point exactly?` : `State a position about ${scopeName} you're willing to defend — agree or disagree with the author. I'll push back.`,
    beginner: `Hi! I've never heard of ${c ? `“${c.name}”` : 'this'} before. Can you explain what it is?`,
  }[mode];
  if (!msgs.length) msgs.push({ role: 'assistant', content: opener });
  if (other && msgs.length === 1) msgs.push({ role: 'user', content: `Compare these two books on the subject they share: areas of agreement, disagreement, different assumptions, different evidence, different conclusions. Ground it in what I've scanned and saved; say clearly where you go beyond that.` });

  $('#tu-box').innerHTML = String(html`
    ${mode === 'tutor' ? html`<div class="bc-chips" style="margin-bottom:14px" id="tu-styles">${STYLES.map(([v, l]) => html`<button class="bc-chip" data-style="${v}">${l}</button>`)}</div>` : ''}
    <div class="bc-chat" id="tu-chat"></div>
    <form class="bc-compose" id="tu-form"><textarea class="bc-input" name="m" placeholder="${mode === 'beginner' ? 'Explain it to them…' : mode === 'debate' ? 'Make your case…' : 'Ask or answer…'}" rows="1"></textarea>${speechSupported() ? html`<button type="button" class="bc-btn ghost" id="tu-mic" aria-label="Speak">${icon('mic', 18)}</button>` : ''}<button class="bc-btn">Send</button></form>
    <p class="bc-small bc-muted">${srcTag('ai')} The tutor cites pages only from what you've scanned and labels outside knowledge. It can still be wrong — check anything important against the source.</p>`);
  const chat = $('#tu-chat');
  const draw = () => { chat.innerHTML = String(html`${msgs.filter(m => !m.hidden).map(m => html`<div class="bc-msg ${m.role === 'user' ? 'me' : 'ai'}">${m.role === 'user' ? m.content : md(m.content)}</div>`)}`); };
  draw();
  let style = 'normal';
  const t0 = Date.now();
  onLeave(() => logActivity('tutor', (Date.now() - t0) / 60000, { mode, scope: scopeName }));
  const send = async content => {
    msgs.push({ role: 'user', content }); draw();
    chat.insertAdjacentHTML('beforeend', '<div class="bc-msg ai" id="tu-wait"><span class="bc-spin"></span></div>');
    chat.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'end' });
    try {
      const r = await ai('tutor', { mode, style, book: bookObj ? `${bookObj.title} by ${(bookObj.authors || []).join(', ')}` : '', concepts: cs, text: text.slice(0, 40000), messages: msgs.map(m => ({ role: m.role, content: m.content })), learner: learnerContext(bookObj?.id) });
      msgs.push({ role: 'assistant', content: r.reply });
    } catch (e) { toast(e.message, 'error'); msgs.pop(); }
    draw(); chat.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    try { const [sv] = await save('conversations', { ...(conv ? { id: conv.id } : {}), mode, title: key, book_id: bookObj?.id || null, concept_id: c?.id || null, messages: msgs.slice(-60) }); conv = sv; } catch { /* not critical */ }
  };
  if (other && msgs[msgs.length - 1].role === 'user') { const last = msgs.pop(); send(last.content); }
  $('#tu-form').onsubmit = e => { e.preventDefault(); const ta = e.target.m; const v = ta.value.trim(); if (!v) return; ta.value = ''; send(v); };
  $('#tu-form textarea').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#tu-form').requestSubmit(); } });
  $$('#tu-styles [data-style]').forEach(b => b.onclick = () => { style = b.dataset.style; $$('#tu-styles .bc-chip').forEach(x => x.classList.toggle('on', x === b)); send(c ? `${b.textContent.trim()}: ${c.name}` : `${b.textContent.trim()}, please.`); });
  let rec = null;
  $('#tu-mic')?.addEventListener('click', e => {
    const ta = $('#tu-form textarea'), b = e.currentTarget;
    if (rec) { rec.stop(); rec = null; b.classList.remove('on'); return; }
    const start = ta.value; b.classList.add('on');
    rec = listen({ onText: (t, i) => { ta.value = (start ? start + ' ' : '') + t + (i ? ' ' + i : ''); }, onError: err => toast(err.message, 'error'), onEnd: () => b.classList.remove('on') });
  });
}
