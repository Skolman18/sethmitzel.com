import { html, raw, icon, cover, fmtDate, plural } from '../ui.js';
import { S, studyBooks, dueCards, newConcepts, masteryOf, memoryOf, concept, book, studyDays, planInput, savePrefs } from '../store.js';
import { dailyPlan } from '../plan.js';
import { LEVEL_SHORT } from './common.js';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late.' : h < 12 ? 'Good morning.' : h < 17 ? 'Good afternoon.' : 'Good evening.';
}

const name = () => S.prefs.display_name || (S.username ? S.username.charAt(0).toUpperCase() + S.username.slice(1) : '');

export function render(main) {
  const due = dueCards(), fresh = newConcepts();
  const reading = studyBooks().filter(b => b.status === 'reading');
  const shelf = [...reading, ...studyBooks().filter(b => b.status !== 'reading')].slice(0, 10);
  const lastBook = reading[0] || studyBooks()[0];
  const retained = S.concepts.filter(c => memoryOf(c.id) && masteryOf(c).level >= 6).length;
  const min = +(S.prefs.session_min || 10);
  const days7 = studyDays(7);

  // one quick thing: the most-forgotten learned concept, else the next new one
  const quick = due[0] || fresh[0];

  const recent = [
    ...S.reviews.slice(-60).map(r => ({ at: r.at, t: r.kind === 'teachback' ? 'Taught back' : r.score >= 0.75 ? 'Recalled' : 'Practiced', c: concept(r.concept_id)?.name, ok: r.score >= 0.75 })),
    ...S.attempts.filter(a => a.finished_at).map(a => ({ at: a.finished_at, t: 'Finished a quiz', c: a.summary?.title, score: a.score })),
  ].filter(x => x.c).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 6);

  main.innerHTML = String(html`
  <section class="bc-hero">
    <div class="bc-eyebrow">${greeting()} ${name() ? html`Welcome back, ${name()}.` : ''}</div>
    <h1>Ready to learn something?</h1>
    <p>Every day is an opportunity to know a little more.</p>
    <div class="bc-actions">
      <a class="bc-action" href="#/scan">${icon('camera', 24)}<b>Scan something</b><small>Photograph pages you're reading</small></a>
      <a class="bc-action" href="#/books/add">${icon('plus', 24)}<b>Add a book</b><small>Title, ISBN or barcode</small></a>
      <a class="bc-action" href="#/learn">${icon('compass', 24)}<b>Learn something new</b><small>Any subject, no book needed</small></a>
      <a class="bc-action" href="${lastBook ? `#/book/${lastBook.id}` : '#/books'}">${icon('books', 24)}<b>Continue learning</b><small>${lastBook ? lastBook.title : 'Pick up where you left off'}</small></a>
    </div>
  </section>

  <div class="bc-today">
    <section class="bc-card">
      <div class="bc-eyebrow">Today's learning</div>
      <h2>${due.length ? html`${plural(due.length, 'concept')} ready for review` : fresh.length ? 'Nothing due — time for something new' : 'You’re all caught up'}</h2>
      <p class="bc-muted">${due.length ? 'Recalling these now, just as they start to fade, is what makes them stick.' : fresh.length ? html`${plural(Math.min(fresh.length, +(S.prefs.new_per_day || 4)), 'new concept')} waiting to be introduced.` : 'Add a book or scan a few pages to give yourself something to learn.'}</p>
      <div class="bc-session-pick" role="group" aria-label="How much time do you have?">
        ${[5, 10, 20, 30].map(m => html`<button data-min="${m}" class="${m === min ? 'on' : ''}" aria-pressed="${m === min}"><b>${m}</b><small>min</small></button>`)}
      </div>
      <div id="plan" aria-live="polite"></div>
      <a class="bc-btn big block" id="sess-go" href="#/study/session?min=${min}">${icon('study')} Start ${min}-minute session</a>
      <p class="bc-small bc-muted" style="margin:10px 0 0">A short session counts. Every recall strengthens the memory.</p>
    </section>
    <section class="bc-card tint">
      <div class="bc-eyebrow">A quick one</div>
      ${quick ? html`<h3>Can you explain “${quick.name}” without looking?</h3>
        <p class="bc-muted bc-small">${quick.book_id ? book(quick.book_id)?.title : ''}</p>
        <div class="bc-row"><a class="bc-btn" href="#/teach?concept=${quick.id}">${icon('mic', 18)} Explain it</a><a class="bc-btn ghost" href="#/study/session?only=${quick.id}">Quiz me</a></div>`
      : html`<h3>Start with one page.</h3><p class="bc-muted">Scan a page of what you're reading and Book Club will turn it into something you can remember.</p><a class="bc-btn" href="#/scan">${icon('camera', 18)} Scan a page</a>`}
      <hr class="bc-rule">
      <div class="bc-stats">
        <div class="bc-stat"><b>${S.concepts.length}</b><span>concepts in your library</span></div>
        <div class="bc-stat"><b>${retained}</b><span>retained over time</span></div>
        <div class="bc-stat"><b>${days7}</b><span>of the last 7 days studied</span></div>
      </div>
    </section>
  </div>

  <section class="bc-section">
    <h2>Your library <a href="#/books">All books →</a></h2>
    ${shelf.length ? html`<div class="bc-shelf">${shelf.map(b => {
      const pct = b.total_pages && b.current_page ? Math.min(100, Math.round(b.current_page / b.total_pages * 100)) : 0;
      return html`<a class="bc-bookcard" href="#/book/${b.id}">${cover(b)}<b>${b.title}</b><small>${(b.authors || []).join(', ')}</small>
        <div class="bc-bar brass"><i style="width:${pct}%"></i></div><small>${b.status === 'finished' ? 'Finished' : pct ? `${pct}% read` : b.status === 'want' ? 'Want to read' : 'Just started'}</small></a>`;
    })}</div>` : html`<div class="bc-card flat bc-empty"><h3>No books yet</h3><a class="bc-btn" href="#/books/add">Add your first book</a></div>`}
  </section>

  ${S.pathways.length ? html`<section class="bc-section"><h2>Your learning pathways <a href="#/learn">All →</a></h2>
    <div class="bc-grid three">${S.pathways.slice(0, 3).map(p => {
      const mods = S.modules.filter(m => m.pathway_id === p.id), done = mods.filter(m => m.status === 'done').length;
      return html`<a class="bc-card flat" style="text-decoration:none;color:inherit" href="#/learn/${p.id}"><h3>${p.title}</h3><p class="bc-small bc-muted">${done} of ${mods.length} modules</p><div class="bc-bar"><i style="width:${mods.length ? done / mods.length * 100 : 0}%"></i></div></a>`;
    })}</div></section>` : ''}

  ${recent.length ? html`<section class="bc-section"><h2>Recent activity <a href="#/progress">Progress →</a></h2>
    <div class="bc-card"><ul class="bc-list">${recent.map(r => html`<li><div class="bc-item" style="cursor:default"><span class="bc-dot" style="background:${raw(r.ok === false ? '#c9b27f' : '#3d6450')}"></span><span class="grow"><b>${r.t}: ${r.c}</b><small>${fmtDate(r.at)}${r.score != null ? ` · ${Math.round(r.score * 100)}%` : ''}</small></span></div></li>`)}</ul></div></section>` : ''}
  `);

  const KIND = { recall: 'Review', intro: 'New', explain: 'Explain why', apply: 'Apply it', teach: 'Teach it back', cumulative: 'Older idea' };
  const setMin = m => {
    main.querySelectorAll('[data-min]').forEach(b => { b.classList.toggle('on', +b.dataset.min === m); b.setAttribute('aria-pressed', String(+b.dataset.min === m)); });
    const p = dailyPlan(planInput(), { minutes: m });
    main.querySelector('#sess-go').href = `#/study/session?min=${m}`;
    main.querySelector('#sess-go').innerHTML = `${icon('study')} Start ${m}-minute session`;
    main.querySelector('#sess-go').classList.toggle('disabled', !p.steps.length);
    main.querySelector('#plan').innerHTML = String(html`<p class="bc-small">${p.summary}</p>
      ${p.steps.length ? html`<details class="bc-plan"><summary class="bc-small">What's in it, and why</summary><ol class="bc-ml bc-small">${p.steps.map(st => html`<li><b>${KIND[st.kind]}${st.name ? `: ${st.name}` : ''}</b> <span class="bc-muted">(~${st.minutes} min)</span><br><span class="bc-muted">${st.reason}</span></li>`)}</ol></details>` : ''}
      ${p.linksToReview ? html`<p class="bc-small"><a href="#/library/map?show=suggested">${p.linksToReview} suggested connection${p.linksToReview > 1 ? 's' : ''} to look over</a> when you have a minute.</p>` : ''}`);
  };
  main.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { setMin(+b.dataset.min); if (!S.cached) savePrefs({ session_min: +b.dataset.min }).catch(() => {}); });
  setMin(min);
}
