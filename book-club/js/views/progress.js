// Progress, achievements, Research & Methodology, and Settings.
import { html, raw, icon, toast, sheet, fmtDate, plural, $, $$ } from '../ui.js';
import { db, aiStatus, aiState } from '../api.js';
import { S, studyBooks, savePrefs, memoryOf, masteryOf, dueCards, studyDays, concept as getConcept } from '../store.js';
import { levelBar, LEVEL_COLORS, LEVEL_SHORT, back } from './common.js';
import { signOut, toggleTheme } from '../app.js';

const DAY = 864e5;

// Achievements reward actual learning, never just opening the app.
function achievements() {
  const lv = S.concepts.map(c => memoryOf(c.id) ? masteryOf(c).level : 2);
  const retained = lv.filter(l => l >= 6).length, mastered = lv.filter(l => l >= 7).length;
  const days = new Set(S.reviews.map(r => new Date(r.at).toDateString()));
  let run = 0, best = 0; for (let i = 0; i < 400; i++) { if (days.has(new Date(Date.now() - i * DAY).toDateString())) { run++; best = Math.max(best, run); } else run = 0; }
  const chapterMastered = S.chapters.some(ch => { const cs = S.concepts.filter(c => c.chapter_id === ch.id); return cs.length >= 3 && cs.every(c => memoryOf(c.id) && masteryOf(c).level >= 5); });
  const delayed = S.reviews.some(r => r.score >= .75 && r.interval_before >= 21);
  const crossBook = S.links.some(l => { const a = getConcept(l.a), b = getConcept(l.b); return a && b && (a.book_id || a.pathway_id) !== (b.book_id || b.pathway_id); });
  const tbUp = (() => { const by = {}; for (const t of S.teachbacks) if (t.score != null) (by[t.concept_id] = by[t.concept_id] || []).push(t.score); return Object.values(by).some(a => a.length >= 2 && a[a.length - 1] - a[0] >= 20); })();
  return [
    ['First Book Added', 'Added a book to your library', studyBooks().length >= 1],
    ['First Page Scanned', 'Turned a printed page into study material', S.pages.length >= 1],
    ['First Recall', 'Answered a question from memory', S.reviews.some(r => r.score >= .75)],
    ['First Teach-Back Completed', 'Explained a concept in your own words', S.teachbacks.length >= 1],
    ['Remembered After Three Weeks', 'Recalled something after a 21-day gap', delayed],
    ['Seven-Day Learning Habit', 'Studied on seven days in a row', best >= 7],
    ['First Chapter Mastered', 'Every concept in a chapter at Strong or better', chapterMastered],
    ['Knowledge Builder', 'Linked ideas from two different sources', crossBook],
    ['Getting Clearer', 'Improved a teach-back score by 20+ points', tbUp],
    ['First Cumulative Examination', 'Finished a cumulative exam', S.attempts.some(a => a.finished_at && /Cumulative/.test(a.summary?.title || ''))],
    ['Deep Thinker', '10 teach-backs scoring 80 or higher', S.teachbacks.filter(t => t.score >= 80).length >= 10],
    ['First 100 Concepts', 'A hundred concepts in your library', S.concepts.length >= 100],
    ['25 Concepts Retained', 'Recalled repeatedly over weeks', retained >= 25],
    ['100 Concepts Retained', 'A real body of lasting knowledge', retained >= 100],
    ['Demonstrated Mastery', 'Explained and applied a concept after weeks of recall', mastered >= 1],
  ];
}

function lineChart(points, { h = 140, label = '' } = {}) {
  if (points.length < 2) return html`<p class="bc-small bc-muted">This chart fills in after a couple more attempts.</p>`;
  const W = 600, H = h, pad = 26, xs = i => pad + i * (W - pad * 2) / (points.length - 1), ys = v => H - pad - v * (H - pad * 2);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(p.v).toFixed(1)}`).join('');
  return html`<svg viewBox="0 0 ${W} ${H}" class="bc-chart" role="img" aria-label="${label}">
    ${[0, .5, 1].map(v => html`<line x1="${pad}" x2="${W - pad}" y1="${ys(v)}" y2="${ys(v)}" stroke="var(--rule)"/><text x="2" y="${ys(v) + 4}" font-size="11" fill="var(--ink3)">${Math.round(v * 100)}</text>`)}
    <path d="${path}" fill="none" stroke="var(--green)" stroke-width="2.5" stroke-linejoin="round"/>
    ${points.map((p, i) => html`<circle cx="${xs(i)}" cy="${ys(p.v)}" r="4" fill="var(--brass)"><title>${p.t}: ${Math.round(p.v * 100)}</title></circle>`)}</svg>`;
}

function weekBars() {
  const weeks = 12, now = Date.now(), bins = new Array(weeks).fill(0), mins = new Array(weeks).fill(0);
  for (const r of S.reviews) { const w = Math.floor((now - Date.parse(r.at)) / (7 * DAY)); if (w < weeks) bins[weeks - 1 - w]++; }
  for (const a of S.activity) { const w = Math.floor((now - Date.parse(a.at)) / (7 * DAY)); if (w < weeks) mins[weeks - 1 - w] += +a.minutes || 0; }
  const max = Math.max(1, ...bins), W = 600, H = 150, bw = (W - 40) / weeks;
  return html`<svg viewBox="0 0 ${W} ${H}" class="bc-chart" role="img" aria-label="Questions answered per week">
    ${bins.map((b, i) => html`<rect x="${20 + i * bw + 4}" y="${H - 24 - (b / max) * (H - 44)}" width="${bw - 8}" height="${(b / max) * (H - 44)}" rx="4" fill="${raw(i === weeks - 1 ? 'var(--brass)' : 'var(--green)')}"><title>${b} answers, ${Math.round(mins[i])} min</title></rect>${b ? html`<text x="${20 + i * bw + bw / 2}" y="${H - 28 - (b / max) * (H - 44)}" font-size="11" text-anchor="middle" fill="var(--ink3)">${b}</text>` : ''}`)}
    <text x="20" y="${H - 6}" font-size="11" fill="var(--ink3)">12 weeks ago</text><text x="${W - 20}" y="${H - 6}" font-size="11" text-anchor="end" fill="var(--ink3)">this week</text></svg>`;
}

export function render(main) {
  const lv = S.concepts.map(c => memoryOf(c.id) ? masteryOf(c).level : 2);
  const retained = lv.filter(l => l >= 6).length;
  const subjects = new Set(studyBooks().flatMap(b => b.subjects || []).concat(S.pathways.flatMap(p => p.subjects || [])));
  const minutes = S.activity.reduce((a, x) => a + (+x.minutes || 0), 0);
  const quizPts = S.attempts.filter(a => a.finished_at && a.score != null).slice().reverse().map(a => ({ v: +a.score, t: `${a.summary?.title || 'Quiz'} · ${fmtDate(a.finished_at)}` }));
  const tbPts = S.teachbacks.filter(t => t.score != null).map(t => ({ v: t.score / 100, t: `${getConcept(t.concept_id)?.name || ''} · ${fmtDate(t.created_at)}` }));
  const ach = achievements();
  main.innerHTML = String(html`
  <div class="bc-eyebrow">Progress</div><h1>What you know now</h1>
  <p class="bc-lead">Measured by what you can still recall and explain over time — not pages read or days opened.</p>
  <div class="bc-card"><div class="bc-stats">
    <div class="bc-stat"><b>${S.concepts.length}</b><span>concepts learned</span></div>
    <div class="bc-stat"><b>${retained}</b><span>retained over weeks</span></div>
    <div class="bc-stat"><b>${dueCards().length}</b><span>need review now</span></div>
    <div class="bc-stat"><b>${studyBooks().filter(b => S.concepts.some(c => c.book_id === b.id)).length}</b><span>books studied</span></div>
    <div class="bc-stat"><b>${subjects.size}</b><span>subjects explored</span></div>
    <div class="bc-stat"><b>${minutes >= 90 ? (minutes / 60).toFixed(1) + ' h' : Math.round(minutes) + ' min'}</b><span>study time logged</span></div>
    <div class="bc-stat"><b>${studyDays(30)}</b><span>days studied (30 days)</span></div>
  </div></div>
  <div class="bc-grid two" style="margin-top:18px">
    <div class="bc-card"><h3>Understanding across everything</h3>${S.concepts.length ? levelBar(S.concepts) : html`<p class="bc-muted bc-small">Nothing yet.</p>`}
      <p class="bc-small bc-muted" style="margin-top:12px">Levels only go up with repeated, spaced recall — and they come back down if something hasn't been reviewed in a long time. Open any concept to see exactly why it's at its level.</p></div>
    <div class="bc-card"><h3>Practice per week</h3>${weekBars()}</div>
    <div class="bc-card"><h3>Quiz scores</h3>${lineChart(quizPts, { label: 'Quiz scores' })}</div>
    <div class="bc-card"><h3>Teach-back scores</h3>${lineChart(tbPts, { label: 'Teach-back scores' })}</div>
  </div>
  <section class="bc-section"><h2>Milestones</h2><div class="bc-badges">${ach.map(([n, d, got]) => html`<div class="bc-badge ${got ? 'got' : ''}"><span class="seal">${got ? '✓' : '·'}</span><span><b>${n}</b><small>${d}</small></span></div>`)}</div></section>
  <p class="bc-small bc-muted" style="margin-top:22px">There's no overall “intelligence score” here on purpose — and no streak to lose. Miss a day and nothing resets; your reviews simply wait for you.</p>`);
}

// ---------------- Research & Methodology ----------------
const TECH = [
  ['Retrieval practice', 'Pulling an idea out of memory — answering a question, explaining it — strengthens it far more than reading it again. Testing isn’t just measurement; it’s how learning happens.',
    'Questions never show the answer first. Most questions are free recall or short answer, not multiple choice. After you answer, you get feedback on what was right and what was missing.',
    'Rated “high utility” by Dunlosky et al. (2013). Benefits are strongest when you get feedback and when tests require recall rather than recognition.'],
  ['Spaced (distributed) practice', 'Spreading reviews out over time beats cramming. The best gap grows with how long you want to remember something.',
    'Every concept has its own schedule: later in the same session, then about a day, then several days, a week, two weeks, a month and beyond. Misses come back sooner; confident successes wait longer. You set your target retention in Settings.',
    'Also rated “high utility.” Cepeda et al. (2006) found the ideal gap depends on the retention interval; Mawson & Kang (2025) found consistent benefits in real classrooms, not just labs.'],
  ['Self-explanation & elaborative interrogation', 'Explaining why something is true, and how it connects to what you know, builds understanding instead of isolated facts.',
    '“Why?” and “Explain it” questions, the Teach It Back studio, and a tutor that asks you to reason rather than handing you answers.',
    'Rated “moderate utility” by Dunlosky et al. — helpful, especially for factual and conceptual material, but less tested across all subjects than practice testing.'],
  ['Learning by teaching', 'Preparing to teach — and actually explaining to someone — makes you organize the idea and exposes gaps.',
    'Teach It Back, the Feynman mode, and “Explain it to a beginner,” where a curious beginner keeps asking until it’s clear whether you can really explain it.',
    'Ribosa & Duran (2022) found a small but real benefit from creating teaching materials for others (average effect about 0.17). Critics note the studies vary in design, so the effect size should be read cautiously.'],
  ['Interleaving', 'Mixing related topics in one practice session helps you tell similar ideas apart and choose the right one.',
    'Review sessions avoid putting two questions from the same chapter back to back when there’s a choice, and cumulative exams mix across books.',
    'Rated “moderate utility.” It helps most with related concepts; mixing unrelated material doesn’t add much, so Book Club doesn’t do that indiscriminately.'],
  ['Cumulative review', 'Older knowledge fades unless it keeps coming back — even after you finish a book.',
    'Longer sessions pull in well-known concepts from all your books, and cumulative exams test across everything.',
    'A practical consequence of the spacing research: retention depends on revisiting material, not on how well you knew it once.'],
  ['Desirable difficulty', 'Learning that takes some effort sticks better — as long as it isn’t so hard you give up.',
    'Questions get harder as a concept’s level rises; hints come before answers; mistakes are treated as information, not failure.',
    'Described in the spacing and retrieval literature (e.g., Carpenter, Pan & Butler, 2022). Too much difficulty without feedback can backfire.'],
  ['Metacognition (calibration)', 'People are often sure about things they’ve got wrong — usually because the material feels familiar from rereading.',
    'You rate your confidence before seeing whether you’re right. Book Club tracks confident-and-wrong answers, brings them back sooner, and never marks them mastered.',
    'Calibration improves with feedback; the confidence-vs-accuracy view is there to make false familiarity visible.'],
  ['Dual coding (visuals)', 'Pairing words with a good diagram can help with relationships, sequences and structures.',
    'The knowledge map shows how your concepts connect, with a stated reason for every line.',
    'Useful when the visual explains a relationship; decorative images don’t help, so Book Club doesn’t add them for show.'],
];

export function method(main) {
  main.innerHTML = String(html`${back('#/', 'Home')}
  <div class="bc-eyebrow" style="margin-top:12px">Research &amp; Methodology</div><h1>Why Book Club works the way it does</h1>
  <p class="bc-lead">Book Club is built around what cognitive and educational psychology have found actually helps people remember and understand — with the limits of that research stated plainly.</p>
  <div class="bc-note" style="margin:18px 0"><b>What doesn't work on its own:</b> rereading, highlighting and summarizing feel productive but were rated “low utility” by Dunlosky et al. (2013) as stand-alone strategies. Book Club uses summaries and highlights as starting points — then tests you.</div>
  ${TECH.map(([t, what, how, ev]) => html`<div class="bc-card flat" style="margin-top:14px"><h2 style="margin-bottom:8px">${t}</h2>
    <dl class="bc-kv"><dt>The idea</dt><dd>${what}</dd><dt>In Book Club</dt><dd>${how}</dd><dt>The evidence</dt><dd>${ev}</dd></dl></div>`)}
  <section class="bc-section"><h2>The memory scheduler</h2><div class="bc-card bc-read">
    <p><b>What it is.</b> Book Club schedules reviews with <b>FSRS-6</b>, the open-source Free Spaced Repetition Scheduler (the one Anki offers), using its <b>published default parameters</b>. It is a line-for-line port of the reference implementation (ts-fsrs 5.4.2, MIT licence), and an automated test checks it against 320 state changes generated by that reference code. The same maths runs in the database, which is what actually saves your schedule.</p>
    <p><b>What it tracks.</b> For each concept: <i>stability</i> (how many days until your chance of recalling it falls to 90%), <i>difficulty</i> (1–10, learned from your answers), and when you last reviewed it. From those it estimates your chance of recalling it today.</p>
    <p><b>What it does not do (yet).</b> FSRS can be <i>optimised</i> — its 21 parameters fitted to one person's review history. Book Club doesn't do that; it uses the defaults, which were fitted to many people's reviews. That's a reasonable starting point, not a personal model of your memory.</p>
    <p><b>Book Club's own rules, on top of FSRS</b> (design choices, not research findings):</p>
    <ul>
      <li>How an answer becomes an FSRS rating: under 50% → <i>Again</i>; under 80%, or a hint used, or “unsure” → <i>Hard</i>; 95%+ and “sure” → <i>Easy</i>; otherwise <i>Good</i>.</li>
      <li>A missed concept comes back about 10 minutes later in the same session.</li>
      <li>Days start at 4 a.m. in your own time zone, so a late-night session counts as that day, and reviews come due at 4 a.m. local time.</li>
      <li>Intervals stay between 1 day and 10 years. Your target retention can be set between 75% and 97% (default 90%).</li>
      <li>Each answer is saved in one step — the schedule, the review and any teach-back or quiz answer together — or not at all. A retry can't be counted twice.</li>
    </ul>
    <p>No scheduler predicts memory perfectly. Every number you see — chance of recall, next review — is an estimate.</p></div></section>
  <section class="bc-section"><h2>Mastery levels</h2><div class="bc-card bc-read">
    <p>These levels are Book Club's own design, meant to stop “I read it” or “I guessed right once” from looking like mastery. A recall only counts as <i>independent</i> when it was correct (80%+), without a hint, and at least 8 hours after you last saw the concept.</p>
    <ol class="bc-ml">
    <li><b>Not encountered</b></li><li><b>Introduced</b> — you've seen it. Reading never counts as learning it.</li><li><b>Learning</b> — answered correctly at least once.</li>
    <li><b>Developing understanding</b> — two or more independent recalls on two or more different days, and your latest answer was right.</li>
    <li><b>Strong understanding</b> — three or more independent recalls on three or more days, memory strength of at least a week, latest answer right, and no confident-but-wrong answers.</li>
    <li><b>Retained</b> — strong, plus a successful recall after a gap of three weeks or more.</li>
    <li><b>Applied / demonstrated mastery</b> — retained, plus a solid or strong Teach It Back and a successful application exercise.</li></ol>
    <p>Levels also come down: a confident wrong answer, or a low estimated chance of recall after a long gap, caps the level until you show you still know it. Every concept page lists the reasons for its level and the next step.</p></div></section>
  <section class="bc-section"><h2>Teach It Back and application</h2><div class="bc-card bc-read">
    <p>Explanations are judged in plain bands — <i>not yet, partly, solid, strong</i> — on accuracy, completeness, clarity, connections, examples and limits. There's no score out of 100, because an AI reading one explanation can't honestly tell a 72 from a 76. You get what you understood, what was missing, what wasn't right, a clearer explanation (what the book says kept apart from outside context), and one follow-up question.</p>
    <p>Application exercises — using an idea on a realistic situation — are recorded separately from recall, because remembering an idea and using it are different skills.</p></div></section>
  <section class="bc-section"><h2>Sources and citations</h2><div class="bc-card bc-read">
    <p>A page number is marked <b>verified</b> only when you've scanned that page of that book and ticked that you checked its text. Quotations are saved only when the words match the page text. Anything else is marked <i>not verified</i>, <i>outside the book</i> or <i>no source</i>. The database applies these rules itself, so they hold even if the app has a bug. Web sources in Research are marked <i>found by search</i> only when the link came back from the search tool itself.</p></div></section>
  <section class="bc-section"><h2>Privacy</h2><div class="bc-card bc-read"><ul>
    <li>Page photos never leave your device. Text recognition runs in your browser (Tesseract.js); only the text you confirm is saved.</li>
    <li>Your data lives in a private database schema that the browser can't read directly — every request goes through functions that check your sign-in and only touch your own rows.</li>
    <li>When AI is switched on, the text needed for that task (for example the confirmed pages of a chapter, or your answer) is sent to the AI provider to produce the reply. The AI service logs only which task ran, which model, how long it took and how many tokens — never your text.</li>
    <li>The offline copy on your device leaves out your notes and teach-back transcripts, and it's removed when you sign out.</li>
    <li>Settings lets you export everything or delete everything.</li></ul></div></section>
  <section class="bc-section"><h2>Limits worth knowing</h2><div class="bc-card bc-read"><ul>
    <li>No technique guarantees retention, and effects differ between people and subjects.</li><li>Most research uses students and course material; self-directed adult learning is less studied.</li>
    <li>AI explanations and grading can be wrong. Book Club labels what came from your pages, what the AI wrote, and what came from outside sources — and grades written answers against a stated rubric so it's consistent.</li></ul></div></section>
  <section class="bc-section"><h2>References</h2><div class="bc-card"><ol class="bc-ml bc-small">
    <li>Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students' learning with effective learning techniques. <i>Psychological Science in the Public Interest, 14</i>(1), 4–58. <a href="https://doi.org/10.1177/1529100612453266" target="_blank" rel="noopener">doi:10.1177/1529100612453266</a></li>
    <li>Carpenter, S. K., Pan, S. C., & Butler, A. C. (2022). The science of effective learning with spacing and retrieval practice. <i>Nature Reviews Psychology, 1</i>, 496–511. <a href="https://doi.org/10.1038/s44159-022-00089-1" target="_blank" rel="noopener">doi:10.1038/s44159-022-00089-1</a></li>
    <li>Roediger, H. L., & Butler, A. C. (2011). The critical role of retrieval practice in long-term retention. <i>Trends in Cognitive Sciences, 15</i>(1), 20–27. <a href="https://doi.org/10.1016/j.tics.2010.09.003" target="_blank" rel="noopener">doi:10.1016/j.tics.2010.09.003</a></li>
    <li>Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks. <i>Psychological Bulletin, 132</i>(3), 354–380. <a href="https://doi.org/10.1037/0033-2909.132.3.354" target="_blank" rel="noopener">doi:10.1037/0033-2909.132.3.354</a></li>
    <li>Ribosa, J., & Duran, D. (2022). Do students learn what they teach when generating teaching materials for others? A meta-analysis through the lens of learning by teaching. <i>Educational Research Review, 37</i>, 100475. <a href="https://doi.org/10.1016/j.edurev.2022.100475" target="_blank" rel="noopener">doi:10.1016/j.edurev.2022.100475</a></li>
    <li>Mawson, R. D., & Kang, S. H. K. (2025). The distributed practice effect on classroom learning: A meta-analytic review of applied research. <i>Behavioral Sciences, 15</i>(6), 771. <a href="https://doi.org/10.3390/bs15060771" target="_blank" rel="noopener">doi:10.3390/bs15060771</a></li>
    <li>Ye, J., Su, J., & Cao, Y. (2022). A stochastic shortest path algorithm for optimizing spaced repetition scheduling. <i>Proceedings of the 28th ACM SIGKDD Conference on Knowledge Discovery and Data Mining</i>, 4381–4390. <a href="https://doi.org/10.1145/3534678.3539081" target="_blank" rel="noopener noreferrer">doi:10.1145/3534678.3539081</a> — the research behind FSRS. FSRS-6 itself: <a href="https://github.com/open-spaced-repetition" target="_blank" rel="noopener noreferrer">open-spaced-repetition on GitHub</a>.</li>
    <li>Kobayashi, K. (2023). Learning by creating teaching materials: Conceptual problems and potential solutions. <i>Frontiers in Psychology, 14</i>, 1095285. <a href="https://doi.org/10.3389/fpsyg.2023.1095285" target="_blank" rel="noopener">doi:10.3389/fpsyg.2023.1095285</a></li>
  </ol></div></section>`);
}

// ---------------- Settings ----------------
export async function settings(main) {
  const p = S.prefs;
  main.innerHTML = String(html`<div class="bc-eyebrow">Settings</div><h1>Your library, your way</h1>
  <div class="bc-grid two">
    <div class="bc-card"><h3>Study</h3><form id="st">
      <label class="bc-field"><span>What should Book Club call you?</span><input name="display_name" maxlength="40" value="${p.display_name || ''}"></label>
      <label class="bc-field"><span>New concepts introduced per day</span><select name="new_per_day">${[2, 3, 4, 6, 8, 12].map(n => html`<option ${+(p.new_per_day || 4) === n ? raw('selected') : ''}>${n}</option>`)}</select></label>
      <label class="bc-field"><span>Default session length</span><select name="session_min">${[5, 10, 20, 30].map(n => html`<option value="${n}" ${+(p.session_min || 10) === n ? raw('selected') : ''}>${n} minutes</option>`)}</select></label>
      <label class="bc-field"><span>How much do you want to remember?</span><select name="retention">${[[0.85, '85% — fewer reviews'], [0.9, '90% — recommended'], [0.95, '95% — more reviews, stronger memory']].map(([v, l]) => html`<option value="${v}" ${+(p.retention || 0.9) === v ? raw('selected') : ''}>${l}</option>`)}</select></label>
      <button class="bc-btn">Save</button></form></div>
    <div class="bc-card"><h3>Appearance</h3><button class="bc-btn ghost" data-theme-toggle>${icon('moon', 18)} Switch light / dark</button>
      <h3 style="margin-top:22px">Account</h3><p>Signed in as <b>${S.username}</b>. Same login as the other tools on this site.</p><button class="bc-btn ghost" id="st-out">Sign out</button></div>
    <div class="bc-card"><h3>AI</h3><div id="st-ai">Checking…</div></div>
    <div class="bc-card"><h3>Your data and privacy</h3>
      <ul class="bc-ml bc-small">
        <li><b>Photos of pages never leave your device.</b> Text is read in your browser (Tesseract.js); only the text you confirm is saved.</li>
        <li><b>Voice</b> is turned into text by your browser's built-in speech recognition; Book Club stores only the transcript, never audio. (On some phones, the browser itself may use its maker's speech service.)</li>
        <li>Your books, notes, concepts and history are stored in a private database (Supabase) that only your signed-in account can read through Book Club.</li>
        <li>When AI features are on, the text needed for that request (page text, your answer or explanation) is sent to the AI provider (Anthropic) to produce the result. It isn't used to show you ads, and Book Club doesn't share it with anyone else.</li>
        <li>Book search uses Open Library (only your search words are sent).</li>
      </ul>
      <div class="bc-row" style="margin-top:12px"><button class="bc-btn ghost" id="st-exp">Export all my data</button><button class="bc-btn quiet" id="st-del" style="color:var(--bad)">Delete all Book Club data</button></div></div>
  </div>`);
  $('#st').onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); await savePrefs({ display_name: f.display_name.trim(), new_per_day: +f.new_per_day, session_min: +f.session_min, retention: +f.retention }); toast('Saved.'); };
  $$('[data-theme-toggle]', main).forEach(b => b.onclick = e => { e.stopPropagation(); toggleTheme(); });
  $('#st-out').onclick = signOut;
  $('#st-exp').onclick = async e => {
    const btn = e.currentTarget; btn.disabled = true;
    try { const d = await db.exportAll(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); a.download = `book-club-export-${new Date().toISOString().slice(0, 10)}.json`; a.click(); }
    catch (err) { toast(err.message, 'error'); } finally { btn.disabled = false; }
  };
  $('#st-del').onclick = () => {
    const s = sheet(html`<h2>Delete everything?</h2><p>This permanently deletes every book, page, note, concept, question, quiz and review in Book Club for <b>${S.username}</b>. Your login stays. It can't be undone — export first if you might want it.</p>
      <label class="bc-field"><span>Type DELETE to confirm</span><input id="dd" autocomplete="off"></label><div class="bc-row end"><button class="bc-btn danger" id="dgo">Delete everything</button></div>`);
    s.el.querySelector('#dgo').onclick = async () => { try { await db.deleteEverything(s.el.querySelector('#dd').value.trim()); try { localStorage.removeItem('bc-cache'); } catch { /* off */ } location.reload(); } catch (err) { toast(err.message, 'error'); } };
  };
  aiState.checked = false;
  const st = await aiStatus();
  $('#st-ai').innerHTML = st.ready ? String(html`<p class="bc-note green">AI is on (${st.provider}). Web search for Research and lessons is <b>${st.web ? 'on' : 'off'}</b>.</p><p class="bc-small bc-muted">Limits: 120 AI requests an hour, 600 a day, per account. Change them with the BC_LIMIT_HOUR / BC_LIMIT_DAY secrets.</p>`)
    : String(html`<p class="bc-note">AI is <b>off</b>. Scanning, notes, starter questions, self-graded quizzes, spaced review, progress and the map all work without it.</p>
      <p class="bc-small"><b>To turn it on</b> (pay-as-you-go with Anthropic — you decide):</p>
      <ol class="bc-ml bc-small"><li>Get an API key at console.anthropic.com.</li><li>In Supabase → project <i>sethmitzel-polls</i> → Edge Functions → Secrets, add <code>ANTHROPIC_API_KEY</code>.</li><li>Optional: <code>BC_WEB_SEARCH</code> = <code>on</code> so Research and lessons cite real web sources (billed per search).</li></ol>
      <p class="bc-small bc-muted">The key stays on the server — it's never sent to your browser.</p>`);
}
