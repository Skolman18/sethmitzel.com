// Learn Anything: turn a goal into a pathway of modules with objectives, lessons, concepts and questions. Plus Research.
import { checkSources, safeUrl } from '../sources.js';
import { html, raw, icon, toast, md, fmtDate, plural, $, $$ } from '../ui.js';
import { ai } from '../api.js';
import { S, save, remove, learnerContext, memoryOf, masteryOf } from '../store.js';
import { back, loading, aiReady, withBusy, levelBar, conceptItem, srcTag, aiSetupNote } from './common.js';
import { go } from '../app.js';
import { makeQuestions } from './books.js';

const EXAMPLES = ['How the Federal Reserve works', 'The U.S. Constitution', 'The fundamentals of accounting', 'How businesses are valued', 'How mortgage amortization works', 'Artificial intelligence, from the ground up'];

export async function render(main, _, q) {
  main.innerHTML = String(html`
  <div class="bc-eyebrow">Learn Anything</div><h1>What do you want to understand?</h1>
  <p class="bc-lead">No book needed. Describe a subject, a question or a skill and Book Club will map out how to learn it — starting small, so you choose how deep to go.</p>
  <div class="bc-card">
    <form id="lp" class="bc-stack">
      <textarea class="bc-input" name="goal" placeholder="I want to understand how the Federal Reserve works." style="min-height:90px" maxlength="1000"></textarea>
      <div class="bc-chips">${EXAMPLES.map(e => html`<button type="button" class="bc-chip" data-ex="${e}">${e}</button>`)}</div>
      <div class="bc-row between"><label class="bc-row bc-small" style="gap:8px">My level <select class="bc-input" name="level" style="width:auto;min-height:40px"><option value="complete beginner">Complete beginner</option><option value="know the basics">I know the basics</option><option value="fairly advanced">Fairly advanced</option></select></label>
        <button class="bc-btn big">${icon('compass', 20)} Map it out</button></div>
    </form>
    <div id="lp-out"></div>
  </div>
  <section class="bc-section"><h2>Research a question</h2>
    <div class="bc-card"><p class="bc-small bc-muted">For a specific question. Answers separate established facts from interpretations, note uncertainty, and list sources with dates when web search is on — never invented links.</p>
      <form id="rs" class="bc-row" style="flex-wrap:nowrap"><input class="bc-input" name="q" value="${q.research ? decodeURIComponent(q.research) : ''}" placeholder="Why did the colonies oppose the Stamp Act?"><button class="bc-btn">Research</button></form>
      <div id="rs-out"></div></div></section>
  ${S.pathways.length ? html`<section class="bc-section"><h2>Your pathways</h2><div class="bc-grid three">${S.pathways.map(p => { const mods = S.modules.filter(m => m.pathway_id === p.id), done = mods.filter(m => m.status === 'done').length;
    return html`<a class="bc-card flat" style="text-decoration:none;color:inherit" href="#/learn/${p.id}"><div class="bc-eyebrow">${(p.subjects || []).slice(0, 2).join(' · ')}</div><h3>${p.title}</h3><p class="bc-small bc-muted">${done} of ${mods.length} modules · started ${fmtDate(p.created_at)}</p><div class="bc-bar"><i style="width:${mods.length ? done / mods.length * 100 : 0}%"></i></div></a>`; })}</div></section>` : ''}`);
  $$('[data-ex]').forEach(b => b.onclick = () => { $('#lp textarea').value = `I want to understand ${b.dataset.ex.charAt(0).toLowerCase() + b.dataset.ex.slice(1)}.`; });
  $('#lp').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), out = $('#lp-out');
    if (!f.goal.trim()) return toast('Describe what you want to learn.', 'error');
    if (!await aiReady(out)) return;
    const r = await withBusy(e.submitter, 'Designing your pathway…', () => ai('pathway', { goal: f.goal, level: f.level, learner: learnerContext() }));
    previewPathway(out, r, f);
  };
  $('#rs').onsubmit = async e => {
    e.preventDefault(); const qq = new FormData(e.target).get('q').trim(), out = $('#rs-out');
    if (!qq) return;
    if (!await aiReady(out)) return;
    const r = await withBusy(e.submitter, 'Researching…', () => ai('research', { question: qq, learner: learnerContext() }));
    const sources = checkSources(r.sources, r._cites);
    out.innerHTML = String(html`<div style="margin-top:16px"><div class="bc-read">${md(r.answer)}</div>
      ${(r.facts || []).length ? html`<h3>Established facts</h3><ul class="bc-ml bc-read">${r.facts.map(x => html`<li>${x}</li>`)}</ul>` : ''}
      ${(r.interpretations || []).length ? html`<h3>Interpretations</h3><ul class="bc-ml bc-read">${r.interpretations.map(x => html`<li>${x.view}${x.who ? html` <span class="bc-muted">— ${x.who}</span>` : ''}</li>`)}</ul>` : ''}
      ${r.uncertainty ? html`<p class="bc-note"><b>Uncertainty:</b> ${r.uncertainty}</p>` : ''}
      <h3>Sources</h3>${sources.length ? html`<ul class="bc-ml bc-small">${sources.map(s => sourceItem(s))}</ul><p class="bc-small bc-muted"><span class="bc-cite cite-ok">found by search</span> means the link came back from the web search itself; <span class="bc-cite cite-warn">not confirmed</span> means the AI named it but the search didn't return it — check before relying on it.</p>` : html`<p class="bc-small bc-muted">No web sources — this answer is from the AI's general knowledge, so treat it as a starting point and check it.</p>`}
      <div class="bc-row"><button class="bc-btn small ghost" id="rs-save">Save to my Question Notebook</button>${srcTag('ai')}</div></div>`);
    $('#rs-save').onclick = async () => { await save('notes', { kind: 'question', body: `${qq}\n\n${r.answer}\n\n${sources.map(s => `- ${s.title}: ${s.url}`).join('\n')}`.slice(0, 19000), source: 'ai', resolved: true }); toast('Saved.'); };
  };
  if (q.research) $('#rs').requestSubmit();
}

function previewPathway(out, r, f) {
  out.innerHTML = String(html`<hr class="bc-rule"><div class="bc-eyebrow">Proposed pathway</div><h2>${r.title}</h2>
    <div class="bc-read"><p>${r.overview}</p></div>
    ${(r.prerequisites || []).length ? html`<p class="bc-small"><b>Helpful to know first:</b> ${r.prerequisites.join('; ')}</p>` : ''}
    ${(r.placement_questions || []).length ? html`<div class="bc-note"><b>Quick check of what you already know:</b><ul class="bc-ml">${r.placement_questions.map(x => html`<li>${x}</li>`)}</ul><span class="bc-small">If these are easy, uncheck the early modules.</span></div>` : ''}
    <h3 style="margin-top:16px">Modules — pick how deep to go</h3>
    <ul class="bc-list">${(r.modules || []).map((m, i) => html`<li><label class="bc-item" style="align-items:flex-start"><input type="checkbox" checked data-m="${i}" style="width:20px;height:20px;margin-top:3px"><span class="grow"><b>${i + 1}. ${m.title}</b><small>${m.why}</small><ul class="bc-ml bc-small" style="margin-top:6px">${(m.objectives || []).map(o => html`<li>${o}</li>`)}</ul></span></label></li>`)}</ul>
    ${(r.resources || []).length ? html`<h3>Reliable places to learn more</h3><ul class="bc-ml bc-small">${r.resources.map(x => html`<li><b>${x.title}</b>${x.publisher ? ` — ${x.publisher}` : ''} <span class="bc-tag">${x.kind}</span>${x.note ? html` <span class="bc-muted">${x.note}</span>` : ''}</li>`)}</ul><p class="bc-small bc-muted">Suggested by AI by name — look them up rather than trusting a link.</p>` : ''}
    <div class="bc-row end"><button class="bc-btn big" id="lp-save">Start this pathway</button></div>`);
  $('#lp-save').onclick = async e => {
    const mods = (r.modules || []).filter((_, i) => out.querySelector(`[data-m="${i}"]`).checked);
    if (!mods.length) return toast('Keep at least one module.', 'error');
    await withBusy(e.currentTarget, 'Saving…', async () => {
      const [p] = await save('pathways', { title: r.title.slice(0, 200), goal: f.goal, level: f.level, overview: r.overview, prerequisites: r.prerequisites || [], subjects: r.subjects || [] });
      await save('modules', mods.map((m, i) => ({ pathway_id: p.id, ord: i, title: m.title, objectives: m.objectives || [], sources: (r.resources || []).slice(0, 6) })));
      go(`#/learn/${p.id}`);
    });
  };
}

export function pathway(main, [id]) {
  const p = S.pathways.find(x => x.id === id);
  if (!p) { main.innerHTML = '<div class="bc-empty"><h2>Pathway not found</h2></div>'; return; }
  const mods = S.modules.filter(m => m.pathway_id === id).sort((a, b) => a.ord - b.ord);
  const cs = S.concepts.filter(c => c.pathway_id === id);
  const done = mods.filter(m => m.status === 'done').length;
  main.innerHTML = String(html`${back('#/learn', 'Learn Anything')}
  <div class="bc-eyebrow" style="margin-top:12px">${(p.subjects || []).join(' · ') || 'Pathway'}</div><h1>${p.title}</h1>
  <div class="bc-split">
    <div class="bc-stack">
      <div class="bc-card"><div class="bc-read"><p>${p.overview}</p></div>${(p.prerequisites || []).length ? html`<p class="bc-small"><b>Prerequisites:</b> ${p.prerequisites.join('; ')}</p>` : ''}</div>
      <div class="bc-card"><h3>Modules</h3><ul class="bc-list">${mods.map((m, i) => html`<li><a class="bc-item" href="#/learn/${id}/module/${m.id}"><span class="bc-dot" style="background:${raw(m.status === 'done' ? 'var(--green)' : m.status === 'learning' ? 'var(--brass)' : 'var(--rule)')}"></span><span class="grow"><b>${i + 1}. ${m.title}</b><small>${m.status === 'done' ? 'Complete' : m.status === 'learning' ? 'In progress' : 'Not started'} · ${plural((m.objectives || []).length, 'objective')}</small></span>${icon('back', 16)}</a></li>`)}</ul></div>
    </div>
    <div class="bc-stack">
      <div class="bc-card"><div class="bc-eyebrow">Progress</div><h2>${done} of ${mods.length} modules</h2><div class="bc-bar"><i style="width:${mods.length ? done / mods.length * 100 : 0}%"></i></div>
        ${cs.length ? html`<h3 style="margin-top:16px">${plural(cs.length, 'concept')}</h3>${levelBar(cs)}<div class="bc-row" style="margin-top:12px"><a class="bc-btn" href="#/quiz?pathway=${id}&n=10">Pathway quiz</a><a class="bc-btn ghost" href="#/teach?pathway=${id}">Teach it back</a></div>` : ''}</div>
      <div class="bc-card tint"><button class="bc-btn quiet small" id="pw-del">${icon('trash', 14)} Delete this pathway</button></div>
    </div>
  </div>`);
  $('#pw-del').onclick = async () => { const { confirmBox } = await import('../ui.js'); if (await confirmBox('Delete this pathway and its modules? Concepts you learned stay in your library.')) { await remove('pathways', id); S.modules = S.modules.filter(m => m.pathway_id !== id); go('#/learn'); } };
}

export async function module(main, [pid, mid]) {
  const p = S.pathways.find(x => x.id === pid), m = S.modules.find(x => x.id === mid);
  if (!p || !m) { main.innerHTML = '<div class="bc-empty"><h2>Module not found</h2></div>'; return; }
  const cs = S.concepts.filter(c => c.module_id === mid);
  const best = S.attempts.filter(a => a.summary?.module_id === mid && a.finished_at).sort((a, b) => b.score - a.score)[0];
  if (best && best.score >= 0.7 && m.status !== 'done') { await save('modules', { id: mid, status: 'done' }); m.status = 'done'; }
  const idx = S.modules.filter(x => x.pathway_id === pid).sort((a, b) => a.ord - b.ord).findIndex(x => x.id === mid);
  const srcs = (m.sources || []).map(x => ({ ...x, url: safeUrl(x.url) })).filter(x => x.url);
  main.innerHTML = String(html`${back(`#/learn/${pid}`, p.title)}
  <div class="bc-eyebrow" style="margin-top:12px">Module ${idx + 1}${m.status === 'done' ? ' · complete' : ''}</div><h1>${m.title}</h1>
  <div class="bc-card tint"><h3>By the end of this module, you should be able to:</h3><ul class="bc-ml">${(m.objectives || []).map(o => html`<li>${o}</li>`)}</ul></div>
  <div class="bc-split" style="margin-top:18px">
    <div class="bc-card" id="md-lesson">${m.lesson ? html`<div class="bc-row between"><div class="bc-eyebrow">Lesson</div>${srcTag('ai')}</div><div class="bc-read">${md(m.lesson)}</div>
      ${srcs.length ? html`<h4 class="bc-serif">Sources</h4><ul class="bc-ml bc-small">${srcs.map(s => sourceItem(s))}</ul>` : html`<p class="bc-small bc-muted">Written by AI from general knowledge (no web sources). Check key facts against a reliable source.</p>`}`
      : html`<p class="bc-muted">The lesson hasn't been written yet.</p><button class="bc-btn brass" id="md-write">${icon('bulb', 18)} Write this lesson</button><div id="md-ai"></div>`}</div>
    <div class="bc-stack">
      <div class="bc-card"><h3>Concepts</h3>${cs.length ? html`${levelBar(cs)}<ul class="bc-list" style="margin-top:10px">${cs.map(c => conceptItem(c))}</ul>` : html`<p class="bc-small bc-muted">Concepts appear once the lesson is written.</p>`}</div>
      <div class="bc-card"><h3>Assessment</h3><p class="bc-small bc-muted">Score 70% or more to complete the module. ${best ? `Best so far: ${Math.round(best.score * 100)}%.` : ''}</p>
        <div class="bc-row"><a class="bc-btn ${cs.length ? '' : 'ghost'}" href="#/quiz?module=${mid}&n=8">Take the assessment</a>${cs[0] ? html`<a class="bc-btn ghost" href="#/teach?concept=${cs[0].id}">Teach it back</a>` : ''}</div>
        ${m.status !== 'done' ? html`<button class="bc-btn quiet small" id="md-done" style="margin-top:8px">I already know this — mark complete</button>` : ''}</div>
    </div>
  </div>`);
  $('#md-done')?.addEventListener('click', async () => { await save('modules', { id: mid, status: 'done' }); go(`#/learn/${pid}`); });
  $('#md-write')?.addEventListener('click', async e => {
    const btn = e.currentTarget;
    if (!await aiReady($('#md-ai'))) return;
    const r = await withBusy(btn, 'Writing the lesson (about a minute)…', () => ai('lesson', { pathway: p.title, module: m.title, objectives: m.objectives, learner: learnerContext() }, { timeout: 180000 }));
    const sources = checkSources(r.sources, r._cites);
    await save('modules', { id: mid, lesson: r.lesson, sources: sources.length ? sources : m.sources, status: 'learning' });
    const saved = (r.concepts || []).length ? await save('concepts', r.concepts.slice(0, 15).map(c => ({ pathway_id: pid, module_id: mid, kind: ['concept', 'term', 'person', 'event', 'date', 'place'].includes(c.kind) ? c.kind : 'concept', name: String(c.name).slice(0, 200), definition: c.definition, explanation: c.explanation, why_matters: c.why_matters, example: c.example, source_kind: sources.some(x => x.status === 'verified') ? 'research' : 'ai_general', source_note: sources.some(x => x.status === 'verified') ? `From the "${m.title}" lesson, researched with web sources.` : `From the "${m.title}" lesson, written by AI from general knowledge.`, subjects: p.subjects || [] }))) : [];
    if (saved.length) {
      if ((r.questions || []).length) {
        const byName = Object.fromEntries(saved.map(c => [c.name.toLowerCase(), c]));
        const types = ['free', 'short', 'mc', 'tf', 'blank', 'scenario', 'explain', 'why'];
        const rows = r.questions.filter(x => x.prompt && types.includes(x.type)).map(x => { const c = byName[String(x.concept || '').toLowerCase()] || saved[0]; return { concept_id: c.id, pathway_id: pid, type: x.type, prompt: x.prompt, choices: x.type === 'mc' ? x.choices : null, answer: x.answer, rubric: x.rubric || [], hint: x.hint || null, difficulty: Math.min(4, Math.max(1, +x.difficulty || 2)), skill: x.skill || null, created_by: 'ai' }; })
          .filter(x => x.type !== 'mc' || (Array.isArray(x.choices) && x.choices.includes(x.answer)));
        if (rows.length) await save('questions', rows);
      } else await makeQuestions(saved, r.lesson, null, null);
      const { suggestLinks } = await import('./books.js'); await suggestLinks(saved);
    }
    toast('Lesson ready.'); go(`#/learn/${pid}/module/${mid}`);
  });
}

function sourceItem(s) {
  return html`<li><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title}</a>${s.publisher ? ` — ${s.publisher}` : ''}${s.date ? ` (${s.date})` : ''}
    ${s.status === 'verified' ? html`<span class="bc-cite cite-ok">found by search</span>` : s.status === 'unverified' ? html`<span class="bc-cite cite-warn">not confirmed</span>` : ''}</li>`;
}
