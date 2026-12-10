// Study & Review: daily sessions, quizzes and exams, results, and the question runner they share.
import { html, raw, icon, toast, sheet, md, fmtDate, plural, $, $$ } from '../ui.js';
import { ai, db } from '../api.js';
import * as G from '../grade.js';
import * as SRS from '../srs.js';
import { S, studyBooks, save, book as getBook, chapter as getChapter, concept as getConcept, questionsOf, reviewsOf, memoryOf, masteryOf, dueCards, newConcepts, planInput, record, introduce, newKey, logActivity, learnerContext, chaptersOf } from '../store.js';
import { dailyPlan } from '../plan.js';
import { srcTag, back, loading, aiReady, withBusy, aiState, aiSetupNote, conceptItem, LEVEL_SHORT } from './common.js';
import { go, onLeave } from '../app.js';

const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Pick the best question for a concept: not the one asked last time, harder as understanding grows.
function pickQuestion(c, { types = null } = {}) {
  let qs = questionsOf(c.id);
  if (types) { const t = qs.filter(q => types.includes(q.type)); if (t.length) qs = t; }
  if (!qs.length) return null;
  const lvl = memoryOf(c.id) ? masteryOf(c).level : 2;
  const lastIds = reviewsOf(c.id).slice(-3).map(r => r.detail?.qid);
  const want = lvl >= 5 ? 3 : lvl >= 4 ? 2.5 : 2;
  return qs.map(q => ({ q, s: Math.abs((q.difficulty || 2) - want) + (lastIds.includes(q.id) ? 3 : 0) + (lvl <= 3 && ['mc', 'tf'].includes(q.type) ? -0.3 : 0) + Math.random() * 0.8 }))
    .sort((a, b) => a.s - b.s)[0].q;
}

// ---------------- hub ----------------
export function hub(main, _, q) {
  const due = dueCards(), fresh = newConcepts();
  const cal = SRS.calibration(S.reviews.filter(r => r.confidence));
  const calTotal = Object.values(cal).reduce((a, b) => a + b, 0);
  const attempts = S.attempts.filter(a => a.finished_at).slice(0, 8);
  const bookSel = q.book || '';
  main.innerHTML = String(html`
  <div class="bc-eyebrow">Study &amp; Review</div><h1>Practice that sticks</h1>
  <p class="bc-lead">Recalling something from memory — not rereading it — is what makes it last. Questions here never show you the answer first.</p>
  <div class="bc-grid two">
    <section class="bc-card">
      <h2>Today's review</h2>
      <div class="bc-stats" style="margin:8px 0 16px"><div class="bc-stat"><b>${due.length}</b><span>due now</span></div><div class="bc-stat"><b>${fresh.length}</b><span>new, not yet introduced</span></div><div class="bc-stat"><b>${S.memory.length}</b><span>in your schedule</span></div></div>
      <div class="bc-row"><a class="bc-btn" href="#/study/session?min=10">Start a 10-minute session</a><a class="bc-btn ghost" href="#/study/session?min=5">5 minutes</a><a class="bc-btn ghost" href="#/study/session?min=30">30 minutes</a></div>
    </section>
    <section class="bc-card">
      <h2>Build a quiz</h2>
      <form id="qz" class="bc-stack">
        <label class="bc-field" style="margin:0"><span>On</span><select name="scope">
          <option value="all">Everything I've studied</option>
          <option value="cumulative">Cumulative — mix all my books</option>
          ${studyBooks().map(b => html`<option value="book:${b.id}" ${bookSel === b.id ? raw('selected') : ''}>${b.title}</option>${chaptersOf(b.id).filter(c => S.questions.some(x => x.chapter_id === c.id)).map(c => html`<option value="chapter:${c.id}">— ${c.label || ''} ${c.title}</option>`)}`)}
          ${S.pathways.map(p => html`<option value="pathway:${p.id}">${p.title}</option>`)}
        </select></label>
        <div class="bc-grid two" style="gap:0 12px">
          <label class="bc-field" style="margin:0"><span>Kind</span><select name="kind"><option value="mixed">Mixed</option><option value="concept">Conceptual understanding</option><option value="apply">Application &amp; scenarios</option><option value="vocab">Vocabulary</option><option value="recall">Quick recall</option></select></label>
          <label class="bc-field" style="margin:0"><span>Length</span><select name="n"><option value="5">5 questions</option><option value="10" selected>10 questions</option><option value="20">20 — full exam</option></select></label>
        </div>
        <label class="bc-field" style="margin:0"><span>Difficulty</span><select name="d"><option value="adaptive">Adaptive (harder as you improve)</option><option value="easy">Easier</option><option value="hard">Difficult exam</option></select></label>
        <button class="bc-btn">Start quiz</button>
      </form>
    </section>
  </div>
  <div class="bc-grid two" style="margin-top:18px">
    <section class="bc-card"><h3>How well do you know what you know?</h3>
      ${calTotal >= 5 ? html`<p class="bc-small bc-muted">From ${calTotal} answers where you rated your confidence first.</p>
        <div class="bc-grid two" style="gap:10px">
          <div class="bc-score"><small>Confident &amp; correct</small><b class="bc-serif" style="font-size:1.6rem">${cal.sureRight}</b></div>
          <div class="bc-score"><small>Unsure but correct</small><b class="bc-serif" style="font-size:1.6rem">${cal.unsureRight}</b></div>
          <div class="bc-score" style="background:var(--badbg)"><small>Confident but wrong</small><b class="bc-serif" style="font-size:1.6rem">${cal.sureWrong}</b></div>
          <div class="bc-score"><small>Unsure &amp; wrong</small><b class="bc-serif" style="font-size:1.6rem">${cal.unsureWrong}</b></div>
        </div>
        <p class="bc-small" style="margin-top:10px">${cal.sureWrong > cal.unsureWrong ? 'You’re sometimes sure about things you’ve got wrong — a sign of false familiarity. Those concepts come back sooner.' : cal.unsureRight > cal.sureRight ? 'You know more than you think. Trust your recall a little more.' : 'Your confidence tracks your accuracy well.'}</p>`
      : html`<p class="bc-muted bc-small">After a few answers, this shows where your confidence matches what you actually know — and where it doesn't.</p>`}
    </section>
    <section class="bc-card"><h3>Find what's underneath</h3>
      <p class="bc-small bc-muted">The Knowledge Gap Finder looks at what you keep missing and finds the missing building block — the prerequisite causing the trouble.</p>
      <div class="bc-row"><button class="bc-btn ghost" id="gap">Find my knowledge gaps</button><button class="bc-btn ghost" id="chal">Knowledge challenge</button><a class="bc-btn ghost" href="#/teach">${icon('mic', 16)} Teach It Back</a></div>
      <div id="gap-out" style="margin-top:14px"></div>
    </section>
  </div>
  ${attempts.length ? html`<section class="bc-section"><h2>Past quizzes</h2><div class="bc-card"><ul class="bc-list">${attempts.map(a => html`<li><a class="bc-item" href="#/quiz/results/${a.id}"><span class="grow"><b>${a.summary?.title || 'Quiz'}</b><small>${fmtDate(a.finished_at)} · ${a.summary?.count || ''} questions</small></span><b class="bc-serif" style="font-size:1.3rem">${Math.round((a.score || 0) * 100)}%</b></a></li>`)}</ul></div></section>` : ''}`);

  $('#qz').onsubmit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const [k, v] = f.scope.split(':'); go(`#/quiz?${k === 'all' || k === 'cumulative' ? `scope=${k}` : `${k}=${v}`}&n=${f.n}&kind=${f.kind}&d=${f.d}`); };
  $('#gap').onclick = e => gapFinder(e.currentTarget, $('#gap-out'));
  $('#chal').onclick = e => challenge(e.currentTarget, $('#gap-out'));
}

async function gapFinder(btn, out) {
  if (!await aiReady(out)) return;
  const weak = S.concepts.filter(c => reviewsOf(c.id).some(r => r.score < 0.6)).slice(0, 30);
  if (!weak.length) { out.innerHTML = String(html`<p class="bc-note green">No repeated misses yet — nothing to diagnose. Keep reviewing and check back.</p>`); return; }
  const data = { weak: weak.map(c => ({ name: c.name, definition: c.definition, misses: reviewsOf(c.id).filter(r => r.score < 0.6).length, book: getBook(c.book_id)?.title })), teachback_gaps: S.teachbacks.slice(-6).map(t => t.evaluation?.gaps).filter(Boolean), known: learnerContext().strong };
  const r = await withBusy(btn, 'Thinking…', () => ai('gaps', { data }));
  out.innerHTML = String(html`${(r.gaps || []).map(g => html`<div class="bc-concept" style="margin-bottom:10px"><div class="bc-eyebrow">Missing piece</div><h3>${g.prerequisite}</h3><p class="bc-small bc-muted">${g.evidence} · affects ${(g.affects || []).join(', ')}</p><div class="bc-read">${md(g.mini_lesson)}</div><p><b>Check yourself:</b> ${g.check_question}</p>
    <button class="bc-btn small ghost" data-addgap="${g.prerequisite}">Add to my library</button></div>`)}`);
  out.querySelectorAll('[data-addgap]').forEach(b => b.onclick = async () => {
    const g = r.gaps.find(x => x.prerequisite === b.dataset.addgap);
    const [c] = await save('concepts', { name: g.prerequisite.slice(0, 200), definition: g.mini_lesson.split(/(?<=\.)\s/)[0], explanation: g.mini_lesson, source_kind: 'ai_general', source_note: 'Added by the Knowledge Gap Finder (AI-written).' });
    await save('questions', { concept_id: c.id, type: 'explain', prompt: g.check_question, answer: g.mini_lesson, rubric: [], created_by: 'ai' });
    b.disabled = true; b.textContent = 'Added'; toast('Added — it’ll come up in your sessions.');
  });
}

async function challenge(btn, out) {
  if (!await aiReady(out)) return;
  const groups = {};
  for (const c of S.concepts) { const k = getBook(c.book_id)?.title || S.pathways.find(p => p.id === c.pathway_id)?.title || 'Other'; (groups[k] = groups[k] || []).push(c.name); }
  if (Object.keys(groups).length < 2) { out.innerHTML = String(html`<p class="bc-note">Challenges connect ideas from two or more books or subjects. Add another book or a Learn Anything pathway first.</p>`); return; }
  const r = await withBusy(btn, 'Building a challenge…', () => ai('challenge', { concepts: Object.entries(groups).map(([k, v]) => ({ source: k, concepts: v.slice(0, 25) })) }));
  const qq = { id: null, type: 'free', prompt: `${r.scenario}\n\n${r.question}`, answer: r.strong_answer, rubric: r.rubric || [], concept_id: null };
  out.innerHTML = String(html`<div class="bc-eyebrow">Knowledge challenge</div><h3>${r.title}</h3><div id="ch-run"></div>`);
  runQuestion($('#ch-run'), qq, { onDone: () => toast('Nice work connecting those.') });
}

// ---------------- daily session ----------------
export async function session(main, _, q) {
  const min = +(q.min || 10);
  const items = [];
  if (q.only) {
    const c = getConcept(q.only);
    if (c) { const qq = pickQuestion(c); if (qq) items.push({ t: 'q', c, q: qq }); else items.push({ t: 'intro', c, noTest: true }); }
  } else {
    // the session runs exactly the plan shown on Home
    const plan = dailyPlan(planInput(), { minutes: min });
    const later = [];
    for (const st of plan.steps) {
      const c = getConcept(st.conceptId);
      if (!c) continue;
      if (st.kind === 'intro') {
        items.push({ t: 'intro', c, reason: st.reason });
        const qq = pickQuestion(c, { types: ['short', 'explain', 'blank', 'mc', 'tf', 'why'] }) || pickQuestion(c);
        if (qq) later.push({ t: 'q', c, q: qq, afterIntro: true, reason: 'Checking the new concept from earlier in this session.' });
      } else if (st.kind === 'teach') items.push({ t: 'teach', c, reason: st.reason });
      else {
        const types = st.kind === 'explain' ? ['explain', 'why'] : st.kind === 'apply' ? ['scenario'] : undefined;
        const qq = pickQuestion(c, types ? { types } : {});
        if (qq) items.push({ t: 'q', c, q: qq, reason: st.reason, kind: st.kind });
      }
    }
    items.push(...later);
  }
  if (!items.length) {
    main.innerHTML = String(html`${back('#/study', 'Study & Review')}<div class="bc-card bc-empty" style="margin-top:16px"><h2>Nothing to review right now</h2>
      <p>${S.concepts.length ? 'Everything is scheduled for later — that’s the spacing working. Come back tomorrow, or learn something new.' : 'Add a book and its concepts (or the starter pack), or scan a few pages, and your sessions will fill up.'}</p>
      <div class="bc-row" style="justify-content:center"><a class="bc-btn" href="#/books">My Books</a><a class="bc-btn ghost" href="#/quiz?scope=all&n=5">Practice anyway</a></div></div>`);
    return;
  }
  runQueue(main, items, { title: q.only ? `Quiz: ${getConcept(q.only)?.name}` : `${min}-minute session`, kind: 'session' });
}

// ---------------- quiz / exam ----------------
export async function quiz(main, _, q) {
  let pool = [];
  let title = 'Quiz';
  const n = Math.min(30, +(q.n || 10));
  if (q.retake) {
    const a = S.attempts.find(x => x.id === q.retake);
    const ids = a?.summary?.missed || [];
    pool = S.questions.filter(x => ids.includes(x.id)); title = `Retake: ${a?.summary?.title || 'missed questions'}`;
  } else if (q.chapter) { pool = S.questions.filter(x => x.chapter_id === q.chapter); const c = getChapter(q.chapter); title = `${c?.label || ''} ${c?.title || 'Chapter'}`.trim(); }
  else if (q.book) { pool = S.questions.filter(x => x.book_id === q.book); title = getBook(q.book)?.title || 'Book'; }
  else if (q.module) { pool = S.questions.filter(x => getConcept(x.concept_id)?.module_id === q.module); title = `Module: ${S.modules.find(m => m.id === q.module)?.title || ''}`; }
  else if (q.pathway) { pool = S.questions.filter(x => x.pathway_id === q.pathway); title = S.pathways.find(p => p.id === q.pathway)?.title || 'Pathway'; }
  else { pool = [...S.questions]; title = q.scope === 'cumulative' ? 'Cumulative exam' : 'Everything'; }
  pool = pool.filter(x => x.concept_id ? getConcept(x.concept_id) : true);
  const kinds = { vocab: ['blank', 'mc', 'short'], concept: ['explain', 'why', 'short', 'free'], apply: ['scenario', 'free'], recall: ['short', 'blank', 'mc', 'tf'] };
  if (kinds[q.kind]) { const f = pool.filter(x => kinds[q.kind].includes(x.type) && (q.kind !== 'vocab' || getConcept(x.concept_id)?.kind === 'term' || x.type === 'blank')); if (f.length >= Math.min(3, n)) pool = f; }
  if (q.d === 'hard') pool = pool.filter(x => x.difficulty >= 3).concat(pool.filter(x => x.difficulty < 3));
  if (q.d === 'easy') pool = pool.filter(x => x.difficulty <= 2).concat(pool.filter(x => x.difficulty > 2));

  if (!pool.length) {
    main.innerHTML = String(html`${back('#/study', 'Study & Review')}<div class="bc-card" style="margin-top:16px"><h2>No questions here yet</h2>
      <p>Questions come from your concepts — from the starter pack, from study materials made from your pages, or ones you write.</p>
      <div id="qz-gen"></div></div>`);
    const cs = q.chapter ? S.concepts.filter(c => c.chapter_id === q.chapter) : q.book ? S.concepts.filter(c => c.book_id === q.book) : [];
    if (cs.length) {
      const box = $('#qz-gen');
      if (await aiReady(box)) {
        box.innerHTML = String(html`<button class="bc-btn" id="qz-make">Write questions for ${plural(cs.length, 'concept')}</button>`);
        $('#qz-make').onclick = async e => { const btn = e.currentTarget; const { makeQuestions } = await import('./books.js'); await withBusy(btn, 'Writing…', () => makeQuestions(cs.slice(0, 15), '', q.book || cs[0].book_id, q.chapter || null)); quiz(main, _, q); };
      }
    }
    return;
  }

  // spread across concepts (one per concept first), cumulative = spread across books too
  const byConcept = {};
  for (const x of shuffle(pool)) (byConcept[x.concept_id] = byConcept[x.concept_id] || []).push(x);
  let groups = Object.values(byConcept);
  if (q.scope === 'cumulative') { const byBook = {}; for (const g of groups) { const k = g[0].book_id || g[0].pathway_id || 'x'; (byBook[k] = byBook[k] || []).push(g); } const lists = Object.values(byBook).map(shuffle); groups = []; for (let i = 0; lists.some(l => l[i]); i++) lists.forEach(l => l[i] && groups.push(l[i])); }
  const picked = [];
  for (let round = 0; picked.length < n && groups.some(g => g[round]); round++) for (const g of groups) { if (g[round] && picked.length < n) picked.push(g[round]); }
  if (q.d === 'adaptive') picked.sort((a, b) => (a.difficulty || 2) - (b.difficulty || 2));
  const items = picked.map(x => ({ t: 'q', c: getConcept(x.concept_id), q: x }));
  runQueue(main, items, { title, kind: 'quiz', quizMeta: { book_id: q.book || null, pathway_id: q.pathway || S.modules.find(m => m.id === q.module)?.pathway_id || null, module_id: q.module || null, kind: q.kind || 'mixed' } });
}

// ---------------- the runner ----------------
async function runQueue(main, items, { title, kind, quizMeta }) {
  const t0 = Date.now();
  const results = [];
  let attempt = null;
  if (kind === 'quiz') {
    try {
      const r = await db.startQuiz({ title, kind: quizMeta.kind, book: quizMeta.book_id, pathway: quizMeta.pathway_id, questionIds: items.map(i => i.q.id).filter(Boolean) });
      attempt = r.attempt; S.attempts.unshift(attempt);
    } catch (e) {
      main.innerHTML = String(html`<div class="bc-card" role="alert"><h2>Couldn't start the quiz</h2><p>${e.message}</p><button class="bc-btn" id="qz-retry">Try again</button></div>`);
      main.querySelector('#qz-retry').onclick = () => runQueue(main, items, { title, kind, quizMeta });
      return;
    }
  }
  let i = 0;
  const total = items.length;
  let finished = false;
  onLeave(() => { if (!finished && results.length) logActivity(kind, (Date.now() - t0) / 60000, { title, answered: results.length, partial: true }); });

  const next = async () => {
    if (i >= items.length) return finish();
    const it = items[i];
    main.innerHTML = String(html`<div class="bc-study">
      <div class="bc-study-top"><a class="bc-btn quiet small" href="#/study">${icon('back', 16)} End</a><div class="bc-bar"><i style="width:${(i / total * 100).toFixed(1)}%"></i></div><span class="bc-small bc-muted">${Math.min(i + 1, total)} / ${total}</span></div>
      <div class="bc-eyebrow">${title}</div>${it.reason ? html`<p class="bc-small bc-muted bc-why">Why this now: ${it.reason}</p>` : ''}<div id="run"></div></div>`);
    const el = $('#run');
    if (it.t === 'intro') return introCard(el, it.c, async () => {
      if (!it.noTest) {
        try { await introduce(it.c.id); }
        catch (e) { toast('Couldn\u2019t add it to your schedule: ' + e.message + ' Try again.', 'error'); return false; }
      }
      i++; next(); return true;
    });
    if (it.t === 'teach') return teachPrompt(el, it.c, () => { i++; next(); });
    runQuestion(el, it.q, {
      concept: it.c, attemptId: attempt?.id,
      onDone: r => { results.push({ ...r, q: it.q, c: it.c }); i++; next(); },
    });
  };

  const finish = async () => {
    finished = true;
    const minutes = (Date.now() - t0) / 60000;
    logActivity(kind, minutes, { title, answered: results.length });
    const scored = results.filter(r => r.score != null);
    const score = scored.length ? scored.reduce((a, r) => a + r.score, 0) / scored.length : 0;
    if (attempt) {
      const byC = {};
      for (const r of scored) { const k = r.c?.name || 'Other'; (byC[k] = byC[k] || []).push(r.score); }
      const summary = { title, module_id: quizMeta?.module_id || null, count: scored.length, minutes: +minutes.toFixed(1),
        byConcept: Object.entries(byC).map(([k, v]) => ({ name: k, score: v.reduce((a, b) => a + b, 0) / v.length, n: v.length, id: scored.find(r => r.c?.name === k)?.c?.id })),
        right: scored.filter(r => r.score >= 0.9).length, partial: scored.filter(r => r.score >= 0.5 && r.score < 0.9).length, wrong: scored.filter(r => r.score < 0.5).length,
        missed: scored.filter(r => r.score < 0.75 && r.q.id).map(r => r.q.id), gaps: scored.flatMap(r => r.feedback?.missing || []).slice(0, 12) };
      await save('quiz_attempts', { id: attempt.id, finished_at: new Date().toISOString(), score: +score.toFixed(3), summary }).catch(() => {});
      return go(`#/quiz/results/${attempt.id}`);
    }
    const good = scored.filter(r => r.score >= 0.75).length;
    main.innerHTML = String(html`<div class="bc-study"><div class="bc-q" style="text-align:center">
      <div class="bc-eyebrow">Session complete</div><h1>${scored.length ? `${good} of ${scored.length} recalled` : 'Nicely done'}</h1>
      <p class="bc-lead">${Math.max(1, Math.round(minutes))} minute${Math.round(minutes) === 1 ? '' : 's'} well spent. ${scored.length && good < scored.length ? 'The ones you missed will come back sooner — that’s how they stick.' : 'These will come back later, just as they start to fade.'}</p>
      ${results.find(r => r.moment) ? html`<div class="bc-moment">${results.find(r => r.moment).moment}</div>` : ''}
      <div class="bc-row" style="justify-content:center;margin-top:20px"><a class="bc-btn" href="#/">Home</a><a class="bc-btn ghost" href="#/study">Study &amp; Review</a></div></div></div>`);
  };
  next();
}

function introCard(el, c, done) {
  const b = c.book_id ? getBook(c.book_id) : null;
  el.innerHTML = String(html`<div class="bc-q"><div class="bc-row between"><span class="bc-tag">New ${c.kind}</span>${srcTag(c.source_kind)}</div>
    <div class="bc-prompt">${c.name}</div>
    ${c.definition ? html`<p class="bc-read" style="font-size:1.1rem">${c.definition}</p>` : ''}
    <dl class="bc-kv">${c.explanation ? html`<dt>In plain English</dt><dd>${c.explanation}</dd>` : ''}${c.why_matters ? html`<dt>Why it matters</dt><dd>${c.why_matters}</dd>` : ''}${c.example ? html`<dt>Example</dt><dd>${c.example}</dd>` : ''}</dl>
    ${b ? html`<p class="bc-small bc-muted" style="margin-top:12px">${b.title}${c.page_ref ? `, ${c.page_ref}` : ''}</p>` : ''}
    <div class="bc-note green" style="margin-top:14px">Read it, then look away and say it to yourself in your own words. You'll be asked about it before this session ends.</div>
    <div class="bc-row end" style="margin-top:16px"><button class="bc-btn big" id="ok">Got it</button></div></div>`);
  el.querySelector('#ok').onclick = async e => { e.currentTarget.disabled = true; const okk = await done(); if (okk === false && el.querySelector('#ok')) el.querySelector('#ok').disabled = false; };
}

function teachPrompt(el, c, done) {
  el.innerHTML = String(html`<div class="bc-q"><span class="bc-tag">Teach it back</span>
    <div class="bc-prompt">Before you finish: explain “${c.name}” as if to someone who has never heard of it.</div>
    <p class="bc-muted">Out loud or typed. Explaining exposes the gaps that re-reading hides.</p>
    <div class="bc-row end"><button class="bc-btn ghost" id="skip">Skip today</button><a class="bc-btn" href="#/teach?concept=${c.id}">${icon('mic', 18)} Start</a></div></div>`);
  el.querySelector('#skip').onclick = done;
}

// One question: attempt → confidence → check → feedback → record.
export function runQuestion(el, qq, { concept: c = null, onDone, attemptId = null } = {}) {
  let hinted = false, conf = null, sel = null;
  const written = !G.isAutoGraded(qq.type);
  const choices = qq.type === 'mc' ? shuffle(qq.choices || []) : qq.type === 'tf' ? ['True', 'False'] : null;
  el.innerHTML = String(html`<div class="bc-q">
    <div class="bc-row between"><span class="bc-tag">${{ free: 'Free response', short: 'Short answer', mc: 'Multiple choice', tf: 'True or false', blank: 'Fill in the blank', scenario: 'Scenario', explain: 'Explain it', why: 'Why?' }[qq.type]}</span>${c ? html`<span class="bc-small bc-muted">${c.name}</span>` : ''}</div>
    <div class="bc-prompt" style="white-space:pre-line">${qq.prompt}</div>
    ${choices ? html`<div class="bc-choices">${choices.map(ch => html`<button class="bc-choice" data-ch="${ch}">${ch}</button>`)}</div>`
      : qq.type === 'blank' ? html`<input class="bc-input" id="ans" autocomplete="off" autocapitalize="off" placeholder="Your answer" style="font-size:1.1rem">`
      : html`<textarea class="bc-input" id="ans" placeholder="Answer in your own words — plain language is perfect." style="min-height:${qq.type === 'short' ? 110 : 170}px"></textarea>
        <div class="bc-row" style="margin-top:6px"><button class="bc-btn quiet small" id="mic">${icon('mic', 16)} Speak</button></div>`}
    <div id="hintbox"></div>
    <div class="bc-conf">How sure are you? ${['Unsure', 'Fairly sure', 'Sure'].map((l, i) => html`<button class="bc-chip" data-conf="${i + 1}">${l}</button>`)}</div>
    <div class="bc-row between" style="margin-top:14px">${qq.hint ? html`<button class="bc-btn quiet" id="hint">${icon('bulb', 16)} Hint</button>` : html`<span></span>`}<div class="bc-row"><button class="bc-btn ghost" id="idk">I don't know</button><button class="bc-btn" id="check">Check</button></div></div>
    <div id="fb"></div></div>`);
  const $e = s => el.querySelector(s);
  el.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { sel = b.dataset.ch; el.querySelectorAll('[data-ch]').forEach(x => x.classList.toggle('sel', x === b)); });
  el.querySelectorAll('[data-conf]').forEach(b => b.onclick = () => { conf = +b.dataset.conf; el.querySelectorAll('[data-conf]').forEach(x => x.classList.toggle('on', x === b)); });
  $e('#hint')?.addEventListener('click', () => { hinted = true; $e('#hintbox').innerHTML = String(html`<p class="bc-note" style="margin-top:12px">${qq.hint}</p>`); $e('#hint').remove(); });
  $e('#mic')?.addEventListener('click', async e => {
    const { listen, speechSupported } = await import('../speech.js');
    if (!speechSupported()) return toast('Voice input isn’t available in this browser — type instead.', 'error');
    const b = e.currentTarget, ta = $e('#ans'), start = ta.value;
    if (b._r) { b._r.stop(); b._r = null; b.innerHTML = String(html`${icon('mic', 16)} Speak`); return; }
    b.innerHTML = '■ Stop'; b._r = listen({ onText: (t, i) => { ta.value = (start ? start + ' ' : '') + t + (i ? ' ' + i : ''); }, onError: err => toast(err.message, 'error'), onEnd: () => { b.innerHTML = String(html`${icon('mic', 16)} Speak`); b._r = null; } });
  });
  if ($e('#ans')) $e('#ans').addEventListener('keydown', e => { if (e.key === 'Enter' && qq.type === 'blank') { e.preventDefault(); $e('#check').click(); } });

  const response = () => choices ? sel : ($e('#ans')?.value || '').trim();
  $e('#idk').onclick = () => finish(0, { response: '', gaveUp: true });
  $e('#check').onclick = async e => {
    const r = response();
    if (!r) return toast(choices ? 'Pick an answer first.' : 'Write an answer first — even a rough one. Trying to recall is what builds memory.', 'error');
    if (!conf) return toast('Say how sure you are first — it helps spot false familiarity.', 'error');
    el.querySelectorAll('button, input, textarea').forEach(x => { if (!x.closest('#fb')) x.disabled = true; });
    if (!written) return finish(G.autoGrade(qq, r), { response: r });
    if (aiState.ready && (qq.rubric || []).length) {
      try {
        const src = c ? `${c.name}: ${c.definition || ''} ${c.explanation || ''}` : '';
        const g = await withBusy(e.currentTarget, 'Reading your answer…', () => ai('grade', { prompt: qq.prompt, rubric: qq.rubric, answer: qq.answer, response: r, source: src }));
        const marks = Object.fromEntries((g.marks || []).map((m, k) => [k, m]));
        return finish(G.rubricScore(qq.rubric, marks), { response: r, feedback: g, marks, gradedBy: 'ai' });
      } catch { toast('AI grading didn’t work this time — mark it yourself below.', 'error'); }
    }
    selfGrade(r);
  };

  function selfGrade(r) {
    const rub = (qq.rubric || []).map(x => typeof x === 'string' ? { point: x, weight: 1 } : x);
    const marks = {};
    $e('#fb').innerHTML = String(html`<div class="bc-verdict partial"><h3>Check your answer</h3>
      <p class="bc-small">Compare what you wrote with a strong answer. Be honest — this only works if the marks are real.</p>
      <div class="bc-note green bc-read" style="margin:10px 0"><b>A strong answer:</b> ${qq.answer}</div>
      ${rub.length ? html`<p class="bc-small"><b>Did your answer include…</b></p><ul class="bc-rubric">${rub.map((x, k) => html`<li><span>${x.point}</span><span class="bc-mark" data-k="${k}"><button data-m="full">Yes</button><button data-m="partial">Partly</button><button data-m="none">No</button></span></li>`)}</ul>`
      : html`<div class="bc-mark" data-k="0" style="gap:8px"><button data-m="full">Got it</button><button data-m="partial">Partly</button><button data-m="none">Missed it</button></div>`}
      <div class="bc-row end"><button class="bc-btn" id="sg">Done</button></div></div>`);
    $e('#fb').querySelectorAll('.bc-mark').forEach(row => row.querySelectorAll('button').forEach(b => b.onclick = () => { marks[row.dataset.k] = b.dataset.m; row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }));
    $e('#sg').onclick = () => {
      const n = rub.length || 1;
      if (Object.keys(marks).length < n) return toast('Mark each point first.', 'error');
      const score = rub.length ? G.rubricScore(rub, marks) : { full: 1, partial: 0.5, none: 0 }[marks[0]];
      finish(score, { response: r, marks, gradedBy: 'self', selfShown: true });
    };
  }

  async function finish(score, { response: r, feedback = null, marks = null, gradedBy = 'auto', gaveUp = false, selfShown = false }) {
    el.querySelectorAll('button, input, textarea').forEach(x => { if (!x.closest('#fb')) x.disabled = true; });
    const v = G.verdict(score);
    if (choices) el.querySelectorAll('[data-ch]').forEach(b => { if (G.norm(b.dataset.ch) === G.norm(qq.answer)) b.classList.add('right'); else if (b.dataset.ch === r) b.classList.add('wrong'); });
    let rec = null, moment = null;
    const key = newKey();   // one key per answer: retrying the save can never count it twice
    const kind = ['scenario', 'apply'].includes(qq.type) ? 'apply' : 'review';
    const saveIt = async () => {
      const before = reviewsOf(c.id).filter(x => x.score >= .8 && !x.hinted).length;
      rec = await record(c.id, { score, confidence: conf, hinted, kind, detail: { qid: qq.id, type: qq.type, by: gradedBy }, key,
        extra: attemptId && qq.id ? { quiz_response: { attempt_id: attemptId, question_id: qq.id, response: String(r ?? '').slice(0, 20000), feedback: feedback ? { feedback: feedback.feedback, missing: feedback.missing, correct: feedback.correct } : null, graded_by: gradedBy } } : null });
      const days = Math.round((Date.now() - Date.parse(memoryOf(c.id)?.first_seen || Date.now())) / 864e5);
      if (score >= .9 && !hinted && before >= 2 && days >= 14) moment = `You first encountered “${c.name}” ${days} days ago. Today you ${written ? 'explained' : 'recalled'} it correctly without any hints.`;
    };
    if (c && qq.id !== null) {
      while (true) {
        try { await saveIt(); break; }
        catch (e) {
          const choice = await new Promise(res => {
            $e('#fb').innerHTML = String(html`<div class="bc-verdict wrong" role="alert"><h3>Your answer wasn't saved</h3><p class="bc-small">${e.message} Nothing was recorded, so your schedule hasn't changed. Trying again is safe — it can't be counted twice.</p>
              <div class="bc-row end"><button class="bc-btn ghost" data-r="skip">Skip without saving</button><button class="bc-btn" data-r="retry">Try again</button></div></div>`);
            $e('#fb').querySelectorAll('[data-r]').forEach(x => x.onclick = () => res(x.dataset.r));
          });
          if (choice === 'skip') { rec = null; break; }
        }
      }
    }
    const confWrong = conf === 3 && score < 0.5;
    $e('#fb').innerHTML = String(html`<div class="bc-verdict ${v.key}"><h3>${gaveUp ? 'Here’s the answer' : v.label}${written && !gaveUp ? html` <span class="bc-small">· ${Math.round(score * 100)}%</span>` : ''}</h3>
      ${gaveUp ? html`<p class="bc-small">Not knowing is useful information — this one will come back soon.</p>` : ''}
      ${feedback?.feedback ? html`<p>${feedback.feedback}</p>` : ''}
      ${feedback?.correct?.length ? html`<p class="bc-small"><b>What you got right:</b></p><ul class="bc-ml bc-small">${feedback.correct.map(x => html`<li>${x}</li>`)}</ul>` : ''}
      ${feedback?.missing?.length ? html`<p class="bc-small"><b>What was missing:</b></p><ul class="bc-ml bc-small">${feedback.missing.map(x => html`<li>${x}</li>`)}</ul>` : ''}
      ${feedback?.misconceptions?.length ? html`<p class="bc-small"><b>Watch out:</b></p><ul class="bc-ml bc-small">${feedback.misconceptions.map(x => html`<li>${x}</li>`)}</ul>` : ''}
      ${!selfShown && (written || score < 1) ? html`<div class="bc-read bc-small" style="margin-top:8px"><b>${written ? 'A strong answer would include' : 'Answer'}:</b> ${feedback?.strong_answer || qq.answer.split('|')[0]}</div>` : ''}
      ${confWrong ? html`<p class="bc-small" style="margin-top:8px"><b>You were sure about this one.</b> That's worth noticing — confident mistakes are the ones that stick if left alone, so it'll come back soon.</p>` : ''}
      ${c ? html`<p class="bc-small bc-muted" style="margin-top:8px">Concept: <a href="#/concept/${c.id}">${c.name}</a>${c.page_ref ? ` · ${getBook(c.book_id)?.title}, ${c.page_ref}` : ''}${rec ? ` · saved · next review ${rec.interval < 1 ? 'later in this session' : `in ${rec.interval < 1.5 ? '1 day' : Math.round(rec.interval) + ' days'}`}` : c && qq.id !== null ? ' · not saved' : ''}${gradedBy === 'ai' ? ' · graded by AI against the rubric' : ''}</p>` : ''}
      ${moment ? html`<div class="bc-moment">${moment}</div>` : ''}
      <div class="bc-row end" style="margin-top:10px"><button class="bc-btn" id="nx">Next →</button></div></div>`);
    $e('#nx').focus();
    $e('#nx').onclick = () => onDone?.({ score, confidence: conf, hinted, feedback, moment });
  }
}

// ---------------- results ----------------
export function results(main, [id]) {
  const a = S.attempts.find(x => x.id === id);
  if (!a) { main.innerHTML = '<div class="bc-empty"><h2>Quiz not found</h2></div>'; return; }
  const s = a.summary || {};
  const by = (s.byConcept || []).slice().sort((x, y) => y.score - x.score);
  const strong = by.filter(x => x.score >= .85), weak = by.filter(x => x.score < .6);
  main.innerHTML = String(html`${back('#/study', 'Study & Review')}
  <div class="bc-study" style="margin-top:14px"><div class="bc-q">
    <div class="bc-eyebrow">${s.title} · ${fmtDate(a.finished_at)}</div>
    <h1>${Math.round((a.score || 0) * 100)}%</h1>
    <div class="bc-stats" style="margin:10px 0 18px"><div class="bc-stat"><b>${s.right || 0}</b><span>correct</span></div><div class="bc-stat"><b>${s.partial || 0}</b><span>partial credit</span></div><div class="bc-stat"><b>${s.wrong || 0}</b><span>not yet</span></div><div class="bc-stat"><b>${s.minutes || 0}</b><span>minutes</span></div></div>
    <h3>By concept</h3>
    <ul class="bc-list">${by.map(x => html`<li><a class="bc-item" href="#/concept/${x.id}"><span class="grow"><b>${x.name}</b><div class="bc-bar" style="margin-top:6px"><i style="width:${Math.round(x.score * 100)}%;background:${raw(x.score >= .85 ? 'var(--ok)' : x.score >= .5 ? 'var(--brass)' : 'var(--bad)')}"></i></div></span><span class="bc-small">${Math.round(x.score * 100)}%</span></a></li>`)}</ul>
    ${strong.length ? html`<p style="margin-top:14px"><b>Strongest:</b> ${strong.map(x => x.name).join(', ')}</p>` : ''}
    ${weak.length ? html`<p><b>To review:</b> ${weak.map(x => x.name).join(', ')}</p>` : ''}
    ${(s.gaps || []).length ? html`<h3 style="margin-top:14px">Knowledge gaps spotted</h3><ul class="bc-ml bc-small">${s.gaps.map(g => html`<li>${g}</li>`)}</ul>` : ''}
    <div class="bc-note green" style="margin-top:16px"><b>Recommended next:</b> ${weak.length ? `Explain “${weak[0].name}” in Teach It Back, then let your spaced reviews bring the rest back over the coming days.` : 'Nothing urgent. Let spaced review do its work — and try a harder or cumulative quiz in a few days.'}</div>
    <p class="bc-small bc-muted" style="margin-top:12px">A quiz score shows what you could recall today — it doesn't prove you'll remember it next month. That's what the spaced reviews are for.</p>
    <div class="bc-row" style="margin-top:16px">${(s.missed || []).length ? html`<a class="bc-btn" href="#/quiz?retake=${a.id}">Retake ${plural(s.missed.length, 'missed question')}</a>` : ''}${weak.length ? html`<a class="bc-btn ghost" href="#/teach?concept=${weak[0].id}">${icon('mic', 16)} Teach it back</a>` : ''}<a class="bc-btn ghost" href="#/">Home</a></div>
  </div></div>`);
}
