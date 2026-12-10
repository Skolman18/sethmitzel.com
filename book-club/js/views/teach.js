// Teach It Back (with Feynman and Explain-to-a-Beginner modes) and the AI tutor / Socratic / debate chat.
import { html, raw, icon, toast, md, fmtDate, $, $$ } from '../ui.js';
import { ai, db, aiStatus } from '../api.js';
import { verifiedPages, refStatus } from '../sources.js';
import { S, save, book as getBook, chapter as getChapter, concept as getConcept, conceptsOf, memoryOf, masteryOf, record, newKey, questionsOf, linksOf, learnerContext, logActivity } from '../store.js';
import { back, loading, aiReady, withBusy, aiState, srcTag, pagesToSource, citeBadge, mdCited } from './common.js';
import { go, onLeave } from '../app.js';
import { listen, speechSupported } from '../speech.js';

const MODES = {
  teach: ['Teach it back', 'Explain it as if you were teaching someone who has never heard of it.'],
  feynman: ['Feynman technique', 'Explain it in the plainest words you can. Wherever you need jargon or get stuck, that’s a gap — go back to the source, then explain it again.'],
  beginner: ['Explain it to a beginner', 'A curious beginner will keep asking more specific questions until it’s clear whether you can really explain it.'],
};

// Bands are qualitative on purpose: an AI reading one explanation can't tell 72 from 76.
export const BANDS = ['not yet', 'partly', 'solid', 'strong'];
export const BAND_SCORE = { 'not yet': 0.3, partly: 0.6, solid: 0.85, strong: 1 };   // only used for scheduling
const DIMS = [['accuracy', 'Accuracy'], ['completeness', 'Completeness'], ['clarity', 'Clarity'], ['relationships', 'How it connects'], ['examples', 'Examples'], ['limitations', 'Limits & disputes']];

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
    <div class="bc-chips" style="margin-bottom:16px">${Object.entries(MODES).map(([k, [l]]) => html`<a class="bc-chip ${k === mode ? 'on' : ''}" href="#/teach?concept=${c.id}&mode=${k}">${l}</a>`)}<a class="bc-chip" href="#/apply?concept=${c.id}">Apply it</a></div>
    <div class="bc-q" id="tb">
      <p class="bc-lead">${MODES[mode][1]}</p>
      <p class="bc-small bc-muted">Judged on substance — is it accurate, complete, connected to other ideas, can you give an example, do you know its limits — not on polish or vocabulary. Don't look at your notes.</p>
      ${speechSupported() ? html`<button class="bc-mic" id="tb-mic" aria-label="Start speaking">${icon('mic', 38)}</button><p class="bc-small bc-muted" style="text-align:center" id="tb-status" aria-live="polite">Tap to speak, or type below.</p>` : html`<p class="bc-note bc-small">Voice input isn't available in this browser, so type your explanation.</p>`}
      <label class="bc-sr" for="tb-text">Your explanation</label>
      <textarea class="bc-input" id="tb-text" placeholder="Your explanation…" style="min-height:200px"></textarea>
      <div class="bc-row between" style="margin-top:12px"><span class="bc-small bc-muted" id="tb-words">0 words</span><button class="bc-btn big" id="tb-go">I'm done — how did I do?</button></div>
    </div>
    <div id="tb-out" style="margin-top:18px" aria-live="polite"></div>
    ${prev.length ? html`<section class="bc-section"><h2>Earlier attempts</h2><div class="bc-card"><ul class="bc-list">${prev.slice().reverse().map(t => html`<li><a class="bc-item" href="#/teach?concept=${c.id}&view=${t.id}"><span class="grow"><b>${fmtDate(t.created_at)} — ${attemptLabel(t)}</b><small>${t.transcript.slice(0, 120)}…</small></span></a></li>`)}</ul></div></section>` : ''}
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
  const key = newKey();          // one key for this attempt, so a retry can't save it twice
  let pages = null;
  $('#tb-go').onclick = async e => {
    const goBtn = e.currentTarget;
    rec?.stop(); rec = null; $('#tb-mic')?.classList.remove('live');
    const transcript = ta.value.trim();
    if ((transcript.match(/\S+/g) || []).length < 12) return toast('Give it a real try — at least a few sentences.', 'error');
    const out = $('#tb-out');
    if (aiState.ready) {
      if (pages === null && c.book_id) { try { pages = await db.pageText(c.book_id, c.chapter_id || null); } catch { pages = []; } }
      const verified = verifiedPages(pages || []);
      const text = pagesToSource((pages || []).filter(p => p.verified)).slice(0, 20000);
      let ev;
      try {
        ev = await withBusy(goBtn, 'Listening closely…', () => ai('teachback', { mode, concept: { name: c.name, definition: c.definition, explanation: c.explanation, why_matters: c.why_matters, example: c.example }, text, transcript,
          previous: prev.slice(-3).map(t => ({ when: t.created_at, band: t.evaluation?.overall_band, missing: t.evaluation?.missing || t.evaluation?.gaps })) }));
      } catch { return selfCheck(out, c, transcript, mode, t0, key); }
      ev.revisit_pages = (ev.revisit_pages || []).filter(r => refStatus(r, verified) === 'verified');
      return saveAttempt(out, c, { mode, transcript, evaluation: { ...ev, version: 2 }, score: BAND_SCORE[ev.overall_band] ?? 0.6, key, t0, verified, prev });
    }
    selfCheck(out, c, transcript, mode, t0, key);
  };
  if (viewing) {
    $('#tb-text').value = viewing.transcript; words();
    if (viewing.evaluation && !viewing.evaluation.self) showEval($('#tb-out'), c, viewing, prev.filter(p => p.id !== viewing.id), null, verifiedPages(await db.pageText(c.book_id, c.chapter_id || null).catch(() => [])));
  }
}

function attemptLabel(t) {
  const ev = t.evaluation || {};
  if (ev.overall_band) return ev.overall_band;
  if (ev.self) return 'self-checked';
  return t.score != null ? `${Math.round(t.score)}/100 (older scoring)` : '';
}

// One atomic save: the explanation, its evaluation and the review it counts as are stored together or not at all.
async function saveAttempt(out, c, { mode, transcript, evaluation, score, key, t0, verified, prev }) {
  out.innerHTML = String(loading('Saving…'));
  try {
    const r = await record(c.id, { score, kind: 'teachback', key, extra: { teachback: { mode, transcript, evaluation } } });
    logActivity('teachback', (Date.now() - t0) / 60000, { concept: c.name });
    const tb = S.teachbacks.find(t => t.id === r.review?.detail?.teachback) || S.teachbacks[S.teachbacks.length - 1];
    if (evaluation.self) { toast('Saved.'); return selfSaved(out, c, r); }
    showEval(out, c, tb, prev, r, verified);
  } catch (e) {
    out.innerHTML = String(html`<div class="bc-note"><b>Your explanation wasn't saved.</b> ${e.message}<div class="bc-row" style="margin-top:10px"><button class="bc-btn" id="tb-retry">Try saving again</button></div></div>`);
    $('#tb-retry').onclick = () => saveAttempt(out, c, { mode, transcript, evaluation, score, key, t0, verified, prev });
  }
}

function nextReviewLine(r) {
  if (!r) return '';
  const d = r.interval;
  const when = d < 1 ? 'later in this session' : d < 1.5 ? 'tomorrow' : `in about ${Math.round(d)} days`;
  return html`<p class="bc-small bc-muted">Saved. Next review of this concept: <b>${when}</b>${r.duplicate ? ' (already saved earlier — nothing was counted twice)' : ''}.</p>`;
}

function selfSaved(out, c, r) {
  out.innerHTML = String(html`<div class="bc-card">${nextReviewLine(r)}<div class="bc-row"><a class="bc-btn" href="#/apply?concept=${c.id}">Now apply it</a><a class="bc-btn quiet" href="#/concept/${c.id}">Back to the concept</a></div></div>`);
}

function pickConcept(main, pool, q) {
  const list = pool.slice().sort((a, b) => (memoryOf(a.id) ? masteryOf(a).level : 2) - (memoryOf(b.id) ? masteryOf(b).level : 2));
  main.innerHTML = String(html`<div class="bc-eyebrow">Teach It Back</div><h1>Explain it in your own words</h1>
  <p class="bc-lead">The quickest way to find out whether you understand something is to explain it. Pick a concept — the ones you know least are first.</p>
  <div class="bc-card">${list.length ? html`<ul class="bc-list">${list.slice(0, 60).map(c => html`<li><a class="bc-item" href="#/teach?concept=${c.id}${q.mode ? `&mode=${q.mode}` : ''}"><span class="grow"><b>${c.name}</b><small>${getBook(c.book_id)?.title || ''}${c.chapter_id ? ` · ${getChapter(c.chapter_id)?.label || ''}` : ''}</small></span><span class="bc-tag lvl">${memoryOf(c.id) ? masteryOf(c).label : 'New'}</span></a></li>`)}</ul>`
    : html`<p class="bc-muted">No concepts yet. Add a book and its concepts first.</p>`}</div>`);
}

function showEval(out, c, tb, prev, saved, verified = new Set()) {
  const ev = tb?.evaluation || {};
  if (!ev.bands) return showLegacy(out, c, tb);
  const sec = (cls, title, arr) => arr?.length ? html`<section class="${cls}"><h4>${title}</h4><ul class="bc-ml">${arr.map(x => html`<li>${x}</li>`)}</ul></section>` : '';
  const lastBand = prev.map(p => p.evaluation?.overall_band).filter(Boolean).slice(-1)[0];
  const ce = ev.clearer_explanation || {};
  out.innerHTML = String(html`<div class="bc-card">
    <div class="bc-row between"><div><div class="bc-eyebrow">Your explanation</div><h2 style="margin:0;text-transform:capitalize">${ev.overall_band}</h2>
      ${lastBand ? html`<p class="bc-small bc-muted" style="margin:2px 0 0">Last time: ${lastBand}</p>` : ''}</div><span class="bc-tag src-ai">AI evaluation</span></div>
    ${ev.encouragement ? html`<p style="margin-top:8px">${ev.encouragement}</p>` : ''}
    <div class="bc-bands">${DIMS.map(([k, l]) => html`<div class="bc-band b-${BANDS.indexOf(ev.bands[k])}"><small>${l}</small><b>${ev.bands[k]}</b></div>`)}</div>
    <p class="bc-small bc-muted">These are judgements, not measurements — an AI reading one explanation can tell "partly" from "strong", not 72 from 76.</p>
    <div class="bc-fb">
      ${sec('ok', 'What you understood', ev.understood)}
      ${sec('mid', 'What was missing', ev.missing)}
      ${ev.incorrect?.length ? html`<section class="bad"><h4>What wasn't right</h4><ul class="bc-ml">${ev.incorrect.map(x => html`<li><b>${x.claim}</b> — ${x.correction}</li>`)}</ul></section>` : ''}
      ${ev.jargon?.length ? html`<section class="mid"><h4>Words you leaned on</h4><p class="bc-small">${ev.jargon.join(', ')} — can you say these more simply?</p></section>` : ''}
      ${ce.from_book || ce.additional_context ? html`<section><h4>A clearer explanation</h4><div class="bc-split">
        ${ce.from_book ? html`<div class="from-book"><div class="bc-eyebrow">From the book</div>${mdCited(ce.from_book, verified)}</div>` : ''}
        ${ce.additional_context ? html`<div class="outside"><div class="bc-eyebrow">Additional context — outside the book</div>${md(ce.additional_context)}</div>` : ''}</div></section>` : ''}
      ${ev.revisit_pages?.length ? html`<section class="mid"><h4>Pages worth rereading</h4><p class="bc-small">${ev.revisit_pages.map(p => citeBadge('verified', p))}</p></section>` : ''}
      ${ev.follow_up ? html`<section class="next"><h4>${ev.vague ? 'That part was vague — try this' : 'One question to go deeper'}</h4><p style="margin:0;font:600 1.2rem/1.35 var(--head)">${ev.follow_up}</p></section>` : ''}
    </div>
    ${nextReviewLine(saved)}
    <div class="bc-row" style="margin-top:16px"><a class="bc-btn ghost" href="#/tutor?concept=${c.id}&mode=socratic&seed=${encodeURIComponent(ev.follow_up || '')}">Answer the question with the tutor</a><a class="bc-btn" href="#/apply?concept=${c.id}">Apply it</a><a class="bc-btn quiet" href="#/teach?concept=${c.id}&mode=${tb.mode}">Try again</a></div>
  </div>`);
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Attempts saved before bands existed keep their original display.
function showLegacy(out, c, tb) {
  const ev = tb?.evaluation || {};
  const sec = (cls, title, arr) => arr?.length ? html`<section class="${cls}"><h4>${title}</h4><ul class="bc-ml">${arr.map(x => html`<li>${x}</li>`)}</ul></section>` : '';
  out.innerHTML = String(html`<div class="bc-card"><div class="bc-eyebrow">Earlier attempt (older scoring)</div>
    <div class="bc-fb">${sec('ok', 'Understood', ev.understood)}${sec('mid', 'Partly understood', ev.partial)}${sec('bad', 'Misunderstood', ev.misunderstood)}${sec('mid', 'Missed', ev.missed)}${sec('bad', 'Gaps', ev.gaps)}</div>
    <div class="bc-row" style="margin-top:16px"><a class="bc-btn" href="#/teach?concept=${c.id}&mode=${tb.mode}">Try again</a></div></div>`);
}

// Without AI: compare against the concept's own card, check off what you covered.
function selfCheck(out, c, transcript, mode, t0, key) {
  const parts = [['definition', 'What it is'], ['explanation', 'How it works, in plain words'], ['why_matters', 'Why it matters'], ['example', 'An example']].filter(([k]) => c[k]);
  if (!parts.length) parts.push(['name', 'The idea itself']);
  const marks = {};
  out.innerHTML = String(html`<div class="bc-card"><div class="bc-eyebrow">Check your explanation</div>
    ${!aiState.ready ? html`<p class="bc-small bc-muted">AI feedback isn't switched on, so compare it yourself. Be strict — this is for you.</p>` : html`<p class="bc-small bc-muted">AI feedback didn't come back, so compare it yourself this time.</p>`}
    <ul class="bc-rubric">${parts.map(([k, l], i) => html`<li><span><b>${l}</b><br><span class="bc-read bc-small">${c[k]}</span></span><span class="bc-mark" role="group" aria-label="${l}" data-k="${i}"><button data-m="full" aria-pressed="false">Covered</button><button data-m="partial" aria-pressed="false">Partly</button><button data-m="none" aria-pressed="false">Missed</button></span></li>`)}</ul>
    <label class="bc-field"><span>What was hardest to explain? (that's your gap)</span><input id="sc-gap" class="bc-input"></label>
    <div class="bc-row end"><button class="bc-btn" id="sc-save">Save attempt</button></div></div>`);
  out.querySelectorAll('.bc-mark').forEach(row => row.querySelectorAll('button').forEach(b => b.onclick = () => { marks[row.dataset.k] = b.dataset.m; row.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); }));
  out.querySelector('#sc-save').onclick = () => {
    if (Object.keys(marks).length < parts.length) return toast('Mark each part first.', 'error');
    const score = parts.reduce((a, _, i) => a + ({ full: 1, partial: .5, none: 0 }[marks[i]]), 0) / parts.length;
    const gap = out.querySelector('#sc-gap').value.trim();
    saveAttempt(out, c, { mode, transcript, evaluation: { self: true, marks, missing: gap ? [gap] : [] }, score, key, t0 });
  };
}

// ---------------- application exercises ----------------
// Tracked separately from recall (review kind "apply"), because knowing an idea and using it are different skills.
export async function apply(main, _, q) {
  const c = q.concept ? getConcept(q.concept) : null;
  if (!c) return go('#/teach');
  const past = S.reviews.filter(r => r.concept_id === c.id && r.kind === 'apply');
  main.innerHTML = String(html`${back(`#/concept/${c.id}`, c.name)}
  <div class="bc-study" style="margin-top:12px"><div class="bc-eyebrow">Apply it${past.length ? ` · ${past.length} earlier` : ''}</div><h1>${c.name}</h1>
  <p class="bc-lead">Use the idea on a realistic situation. You're graded on your reasoning, not on reaching one "right" answer.</p>
  <div id="ap-box"></div></div>`);
  const box = $('#ap-box');
  const scenarioQs = questionsOf(c.id).filter(x => x.type === 'scenario' && (x.rubric || []).length);
  let ex = null;
  if (aiState.ready || (await aiStatus()).ready) {
    box.innerHTML = String(loading('Writing a scenario…'));
    try {
      const b = c.book_id ? getBook(c.book_id) : null;
      ex = await ai('apply', { concept: { name: c.name, definition: c.definition, explanation: c.explanation, example: c.example }, subjects: b?.subjects || [], learner: learnerContext(c.book_id) });
      ex = { prompt: `${ex.scenario}\n\n${ex.question}`, rubric: ex.rubric, answer: ex.strong_answer, hint: ex.hint, src: 'ai' };
    } catch (e) { toast(e.message, 'error'); ex = null; }
  }
  if (!ex && scenarioQs.length) { const s = scenarioQs[Math.floor(Math.random() * scenarioQs.length)]; ex = { prompt: s.prompt, rubric: s.rubric, answer: s.answer, hint: s.hint, src: s.source || 'me' }; }
  if (!ex) {
    box.innerHTML = String(html`<div class="bc-note">There's no scenario question for this concept yet${aiState.ready ? '' : ', and AI is off'}. Add one from the concept page (question type "Scenario"), or try Teach It Back.</div>`);
    return;
  }
  const key = newKey();
  const t0 = Date.now();
  box.innerHTML = String(html`<div class="bc-q"><div class="bc-row between"><span class="bc-eyebrow">Scenario</span>${srcTag(ex.src)}</div>${md(ex.prompt)}
    <label class="bc-sr" for="ap-text">Your reasoning</label>
    <textarea class="bc-input" id="ap-text" style="min-height:180px" placeholder="Walk through your reasoning…"></textarea>
    ${ex.hint ? html`<details class="bc-small"><summary>Need a nudge?</summary>${ex.hint}</details>` : ''}
    <div class="bc-row end" style="margin-top:10px"><button class="bc-btn" id="ap-go">Check my reasoning</button></div></div><div id="ap-out" aria-live="polite" style="margin-top:16px"></div>`);
  let hinted = false;
  box.querySelector('details')?.addEventListener('toggle', () => { hinted = true; });
  $('#ap-go').onclick = async e => {
    const response = $('#ap-text').value.trim();
    if ((response.match(/\S+/g) || []).length < 15) return toast('Give it a real go first — a few sentences of reasoning.', 'error');
    const out = $('#ap-out');
    let marks = null, fb = null;
    if (aiState.ready) {
      try { fb = await withBusy(e.currentTarget, 'Reading your reasoning…', () => ai('grade', { mode: 'reasoning', prompt: ex.prompt, rubric: ex.rubric, answer: ex.answer, response })); marks = fb.marks; } catch { /* self-grade */ }
    }
    const finish = async marks => {
      const total = ex.rubric.reduce((a, r) => a + (r.weight || 1), 0);
      const score = ex.rubric.reduce((a, r, i) => a + (r.weight || 1) * ({ full: 1, partial: .5, none: 0 }[marks[i]] || 0), 0) / total;
      out.innerHTML = String(loading('Saving…'));
      try {
        const r = await record(c.id, { score, hinted, kind: 'apply', key, detail: { scenario: ex.prompt.slice(0, 500), graded_by: fb ? 'ai' : 'self', response: response.slice(0, 4000), marks } });
        logActivity('apply', (Date.now() - t0) / 60000, { concept: c.name });
        out.innerHTML = String(html`<div class="bc-card"><div class="bc-eyebrow">${fb ? 'AI feedback on your reasoning' : 'Your self-check'}</div>
          ${fb?.feedback ? html`<p>${fb.feedback}</p>` : ''}
          ${fb?.missing?.length ? html`<h4>What your reasoning missed</h4><ul class="bc-ml">${fb.missing.map(x => html`<li>${x}</li>`)}</ul>` : ''}
          ${fb?.misconceptions?.length ? html`<h4>Worth correcting</h4><ul class="bc-ml">${fb.misconceptions.map(x => html`<li>${x}</li>`)}</ul>` : ''}
          <details><summary>A strong answer</summary>${md(ex.answer || '')}</details>
          ${nextReviewLine(r)}
          <div class="bc-row"><a class="bc-btn" href="#/apply?concept=${c.id}&n=${Date.now()}">Another scenario</a><a class="bc-btn quiet" href="#/concept/${c.id}">Back to the concept</a></div></div>`);
      } catch (err) {
        out.innerHTML = String(html`<div class="bc-note"><b>Not saved.</b> ${err.message} <button class="bc-btn small" id="ap-retry">Try again</button></div>`);
        $('#ap-retry').onclick = () => finish(marks);
      }
    };
    if (marks) return finish(marks);
    // self-grade against the rubric
    const m = {};
    out.innerHTML = String(html`<div class="bc-card"><div class="bc-eyebrow">Check your reasoning against these points</div>
      <ul class="bc-rubric">${ex.rubric.map((r, i) => html`<li><span>${r.point}</span><span class="bc-mark" role="group" data-k="${i}"><button data-m="full">Yes</button><button data-m="partial">Partly</button><button data-m="none">No</button></span></li>`)}</ul>
      <div class="bc-row end"><button class="bc-btn" id="ap-save">Save</button></div></div>`);
    out.querySelectorAll('.bc-mark').forEach(row => row.querySelectorAll('button').forEach(b => b.onclick = () => { m[row.dataset.k] = b.dataset.m; row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }));
    $('#ap-save').onclick = () => Object.keys(m).length < ex.rubric.length ? toast('Mark each point first.', 'error') : finish(ex.rubric.map((_, i) => m[i]));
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
  // Only pages the learner confirmed are sent, so every page the tutor can cite is one we can check.
  let text = '', verified = new Set();
  try {
    if (bookObj) { const ps = (await db.pageText(bookObj.id, ch?.id || null)).filter(p => p.verified); verified = verifiedPages(ps); text = pagesToSource(ps); }
    if (other) { const ps2 = (await db.pageText(other.id)).filter(p => p.verified); text = `BOOK A — ${bookObj.title}:\n${text.slice(0, 18000)}\n\nBOOK B — ${other.title} (its page numbers are NOT checked here):\n${pagesToSource(ps2).slice(0, 18000)}`; }
  } catch { /* fine */ }
  const accepted = (c ? linksOf(c.id) : S.links).filter(l => l.status === 'accepted').slice(0, 20)
    .map(l => ({ a: getConcept(l.a)?.name, b: getConcept(l.b)?.name, relation: l.relation, why: l.why })).filter(l => l.a && l.b);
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
    <div class="bc-chat" id="tu-chat" aria-live="polite"></div>
    <form class="bc-compose" id="tu-form"><textarea class="bc-input" name="m" placeholder="${mode === 'beginner' ? 'Explain it to them…' : mode === 'debate' ? 'Make your case…' : 'Ask or answer…'}" rows="1"></textarea>${speechSupported() ? html`<button type="button" class="bc-btn ghost" id="tu-mic" aria-label="Speak">${icon('mic', 18)}</button>` : ''}<button class="bc-btn">Send</button></form>
    <p class="bc-small bc-muted">${srcTag('ai')} Page numbers the tutor gives are checked against your confirmed pages: <span class="bc-cite cite-ok">p. 12 ✓</span> is on a page you confirmed; <span class="bc-cite cite-warn">not verified</span> means it isn't. It labels outside knowledge, and it can still be wrong.</p>`);
  const chat = $('#tu-chat');
  const draw = () => { chat.innerHTML = String(html`${msgs.filter(m => !m.hidden).map(m => html`<div class="bc-msg ${m.role === 'user' ? 'me' : 'ai'}">${m.role === 'user' ? m.content : mdCited(m.content, other ? new Set() : verified)}</div>`)}`); };
  draw();
  let style = 'normal';
  const t0 = Date.now();
  onLeave(() => logActivity('tutor', (Date.now() - t0) / 60000, { mode, scope: scopeName }));
  const send = async content => {
    msgs.push({ role: 'user', content }); draw();
    chat.insertAdjacentHTML('beforeend', '<div class="bc-msg ai" id="tu-wait"><span class="bc-spin"></span></div>');
    chat.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'end' });
    try {
      const r = await ai('tutor', { mode, style, book: bookObj ? `${bookObj.title} by ${(bookObj.authors || []).join(', ')}` : '', concepts: cs, text: text.slice(0, 40000), links: accepted, messages: msgs.map(m => ({ role: m.role, content: m.content })), learner: learnerContext(bookObj?.id) });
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
