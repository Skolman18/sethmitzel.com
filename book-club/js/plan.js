// Today's plan: what to study, in what order, and why — sized to the time the learner has.
// Pure function (no DOM, no network) so it can be tested. The daily session runs exactly this plan.
import { retrievability } from './fsrs.js';
import { mastery, learningDay, DAY } from './srs.js';

// Rough minutes per activity; shown to the learner as estimates, not promises.
export const COST = { recall: 1, intro: 1.5, explain: 3, apply: 4, teach: 5, cumulative: 1 };

const pct = x => `${Math.round(x * 100)}%`;
const days = n => n < 1.5 ? '1 day' : `${Math.round(n)} days`;

/**
 * @param {object} d
 *   concepts: [{ id, name, group, in_review, qtypes: ['short','scenario',…] }]
 *   memory:   [{ concept_id, stability, last_review, due_at, first_seen }]
 *   reviews:  [{ concept_id, at, score, confidence, hinted, kind }]
 *   teachbacks, links: as stored
 *   prefs:    { new_per_day, tz }
 * @param {{ minutes:number, now?:number }} o
 */
export function dailyPlan(d, { minutes = 10, now = Date.now() } = {}) {
  minutes = Math.max(3, Math.min(120, +minutes || 10));
  const tz = d.prefs?.tz;
  const mem = new Map((d.memory || []).map(m => [m.concept_id, m]));
  const revs = new Map();
  for (const r of d.reviews || []) { if (!revs.has(r.concept_id)) revs.set(r.concept_id, []); revs.get(r.concept_id).push(r); }
  const byId = new Map((d.concepts || []).map(c => [c.id, c]));
  const has = (c, types) => (c.qtypes || []).some(t => !types || types.includes(t));
  const steps = [];
  const used = new Set();
  let budget = minutes;
  const add = (kind, c, reason, extra = {}) => {
    if (c && used.has(c.id)) return false;
    if (COST[kind] > budget + 0.01) return false;
    steps.push({ kind, conceptId: c?.id || null, name: c?.name || '', group: c?.group || '', reason, minutes: COST[kind], ...extra });
    budget -= COST[kind];
    if (c) used.add(c.id);
    return true;
  };

  // 1) due reviews, weakest memory first
  const due = [];
  for (const c of d.concepts || []) {
    const m = mem.get(c.id);
    if (!c.in_review || !m || !has(c) || Date.parse(m.due_at) > now) continue;
    const t = m.last_review ? Math.max(0, (now - Date.parse(m.last_review)) / DAY) : 0;
    const r = m.last_review && +m.stability > 0 ? retrievability(t, +m.stability) : 0;
    const hist = (revs.get(c.id) || []).slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    const last = hist[hist.length - 1];
    due.push({ c, r, t, m, last });
  }
  due.sort((a, b) => a.r - b.r);
  // spread groups (books/chapters) apart so the same topic doesn't come up back to back
  const ordered = [];
  const pool = due.slice();
  while (pool.length) {
    const prev = ordered[ordered.length - 1];
    let i = pool.findIndex(x => !prev || x.c.group !== prev.c.group);
    if (i < 0) i = 0;
    ordered.push(pool.splice(i, 1)[0]);
  }
  // leave room for one new idea and one deeper activity when the time allows
  const reserve = minutes >= 10 ? COST.intro + COST.explain : minutes >= 5 ? COST.intro : 0;
  let dueTaken = 0;
  for (const x of ordered) {
    if (budget - COST.recall < reserve - 0.01 && dueTaken >= 2) break;
    let why;
    if (x.last && x.last.score < 0.5) why = `You missed this on your last try — a quick retry helps it stick.`;
    else if (x.last && x.last.confidence === 3 && x.last.score < 0.8) why = `Last time you felt sure but weren't quite right — worth checking again.`;
    else why = `Due for review. Estimated chance you'd recall it right now: ${pct(x.r)} (last seen ${days(x.t)} ago).`;
    if (add('recall', x.c, why, { retrievability: x.r })) dueTaken++;
  }
  const waiting = ordered.length - dueTaken;

  // 2) new concepts, within the daily limit
  const perDay = Math.max(0, Math.min(20, +(d.prefs?.new_per_day ?? 4)));
  const today = learningDay(now, tz);
  const introducedToday = (d.memory || []).filter(m => m.first_seen && learningDay(Date.parse(m.first_seen), tz) === today).length;
  let room = Math.max(0, perDay - introducedToday);
  const fresh = (d.concepts || []).filter(c => c.in_review && !mem.has(c.id) && has(c));
  for (const c of fresh) {
    if (!room) break;
    if (add('intro', c, `New${c.group_name ? ` from ${c.group_name}` : ''}. You'll see it, then get a question on it at the end of the session.`)) room--;
    else break;
  }

  // 3) go deeper on something you can already recall
  const known = (d.concepts || []).filter(c => mem.has(c.id) && !used.has(c.id)).map(c => ({ c, ms: mastery(mem.get(c.id), revs.get(c.id) || [], now) }));
  const explainable = known.filter(x => x.ms.level >= 4 && !x.ms.explained).sort((a, b) => b.ms.level - a.ms.level);
  if (explainable.length && budget >= COST.teach && minutes >= 20) add('teach', explainable[0].c, `You can recall "${explainable[0].c.name}" — now check you understand it by explaining it in your own words.`);
  else {
    const e = known.find(x => x.ms.level >= 3 && has(x.c, ['explain', 'why']) && !used.has(x.c.id));
    if (e) add('explain', e.c, `You know the basics — this question asks you to explain how or why, which builds understanding beyond recall.`);
  }
  const applicable = known.filter(x => x.ms.level >= 5 && !x.ms.applied && !used.has(x.c.id));
  const ap = applicable.find(x => has(x.c, ['scenario'])) || known.find(x => x.ms.level >= 3 && has(x.c, ['scenario']) && !used.has(x.c.id));
  if (ap && minutes >= 10) add('apply', ap.c, ap.ms.level >= 5 ? `Strong recall, not yet used on a real situation — an application question tests whether you can use it.` : `An application question: using the idea, not just remembering it.`);

  // 4) cumulative review in longer sessions: well-known ideas that haven't come up in a while
  if (minutes >= 30) {
    const old = known.filter(x => x.ms.level >= 4 && !used.has(x.c.id) && has(x.c))
      .map(x => ({ ...x, last: Math.max(0, ...(revs.get(x.c.id) || []).map(r => Date.parse(r.at))) }))
      .sort((a, b) => a.last - b.last).slice(0, 3);
    for (const x of old) add('cumulative', x.c, `Hasn't come up in ${days((now - x.last) / DAY)}. Mixing older material in keeps it from quietly fading.`);
  }

  // things to decide that aren't study steps
  const toReview = (d.links || []).filter(l => l.status === 'suggested' && byId.has(l.a) && byId.has(l.b)).length;

  const used_min = Math.round((minutes - budget) * 10) / 10;
  return {
    minutes, estimated: used_min, steps,
    waiting,                       // due reviews that didn't fit — they simply wait; nothing is lost
    newLeft: Math.max(0, fresh.length - steps.filter(s => s.kind === 'intro').length),
    linksToReview: toReview,
    summary: summarize(steps, waiting, minutes),
  };
}

function summarize(steps, waiting, minutes) {
  if (!steps.length) return waiting ? 'Your reviews need more time than this — try a longer session.' : 'Nothing is due. Add something new, or come back later.';
  const n = k => steps.filter(s => s.kind === k).length;
  const parts = [];
  if (n('recall')) parts.push(`${n('recall')} review${n('recall') > 1 ? 's' : ''}`);
  if (n('intro')) parts.push(`${n('intro')} new concept${n('intro') > 1 ? 's' : ''}`);
  if (n('explain')) parts.push('one explain-why question');
  if (n('apply')) parts.push('one application question');
  if (n('teach')) parts.push('one teach-back');
  if (n('cumulative')) parts.push(`${n('cumulative')} older idea${n('cumulative') > 1 ? 's' : ''}`);
  const s = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
  return `About ${Math.round(steps.reduce((a, x) => a + x.minutes, 0))} of your ${minutes} minutes: ${s}.${waiting ? ` ${waiting} more review${waiting > 1 ? 's' : ''} can wait for another day — that's fine.` : ''}`;
}
