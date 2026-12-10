// Book Club memory engine.
//
//  1. Memory model: FSRS-6 (fsrs.js) — stability, difficulty and recall probability.
//  2. Book Club policy (our own design choices, not part of FSRS, documented on the Methodology page):
//     - how an answer becomes an FSRS rating (score, confidence, hint);
//     - a missed concept comes back 10 minutes later in the same session (a "relearning step");
//     - days are counted as learning days that start at 4:00 a.m. in your own time zone;
//     - intervals are at least 1 day and at most MAX_DAYS.
//  3. Mastery levels: computed from the full answer history, with reasons and a next step.
//
// The database function bc_record_review runs the same rules (bc._fsrs_next / bc._rating) and is the
// authority; preview() here is only used to explain a schedule before or after an answer.

import * as F from './fsrs.js';

export const DAY = 864e5;
export const MAX_DAYS = 3650;            // never schedule more than ~10 years out
export const RELEARN_MINUTES = 10;
export const DAY_START_HOUR = 4;
export const RETENTION_MIN = 0.75, RETENTION_MAX = 0.97;
export const SCHEDULER = 'fsrs-6';

export const recall = (S, days) => F.retrievability(Math.max(0, days), S);
export const clampRetention = r => Math.min(RETENTION_MAX, Math.max(RETENTION_MIN, Number.isFinite(+r) && +r > 0 ? +r : 0.9));

// ---------- learning days (4 a.m. local rollover) ----------
// Wall-clock time of an instant in a time zone, expressed as a UTC millisecond count.
function wall(ts, tz) {
  let f;
  try { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
  catch { f = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
  const p = Object.fromEntries(f.formatToParts(new Date(ts)).map(x => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
}
// Integer learning-day number: the local date, where a day starts at 4:00 a.m. (same rule as bc._lday in SQL).
export function learningDay(ts, tz = 'UTC') {
  return Math.floor((wall(+new Date(ts), tz) - DAY_START_HOUR * 3600e3) / DAY);
}
export const elapsedDays = (from, to, tz) => Math.max(0, learningDay(to, tz) - learningDay(from, tz));

// The instant that is 4:00 a.m. local time on the learning day `n` days after `ts`.
export function dueAtDayStart(ts, n, tz = 'UTC') {
  const target = (learningDay(ts, tz) + n) * DAY + DAY_START_HOUR * 3600e3;   // wall-clock ms
  let t = target;
  for (let i = 0; i < 3; i++) t = target - (wall(t, tz) - t);
  return new Date(t);
}

// ---------- answer → rating (Book Club policy) ----------
// score 0..1, confidence 1 (guessing) / 2 (fairly sure) / 3 (sure), hinted = used a hint first
export function ratingOf(score, confidence = 2, hinted = false) {
  const s = Number(score);
  if (!Number.isFinite(s) || s < 0 || s > 1) throw new Error('score must be between 0 and 1');
  const c = [1, 2, 3].includes(+confidence) ? +confidence : 2;
  if (s < 0.5) return 1;                         // Again — not recalled
  if (s < 0.8 || hinted) return 2;               // Hard — partly, or only with a hint
  if (c === 1) return 2;                         // a correct guess is weak evidence
  if (s >= 0.95 && c === 3) return 4;            // Easy — complete and certain
  return 3;                                      // Good
}
export const RATING_NAME = ['', 'Again', 'Hard', 'Good', 'Easy'];

export function newMemory(conceptId, now = Date.now()) {
  return { concept_id: conceptId, due_at: new Date(now).toISOString(), stability: 0, difficulty: 0, reps: 0, lapses: 0, streak: 0,
    last_review: null, first_seen: new Date(now).toISOString(), explained_ok: false, applied_ok: false, scheduler: SCHEDULER };
}

// What would happen if this answer were recorded now. Mirrors bc_record_review in the database.
export function preview(mem, { score, confidence = 2, hinted = false, kind = 'review', now = Date.now(), retention = 0.9, tz = 'UTC' }) {
  const m = { ...(mem || newMemory(null, now)) };
  const g = ratingOf(score, confidence, hinted);
  const first = !(m.stability > 0) || !m.last_review;
  const t = first ? 0 : elapsedDays(m.last_review, now, tz);
  const r = first ? null : recall(+m.stability, t);
  const next = F.nextState(first ? null : { stability: +m.stability, difficulty: +m.difficulty }, t, g);
  let interval, due;
  if (g === 1) { interval = RELEARN_MINUTES / 1440; due = new Date(now + RELEARN_MINUTES * 60e3); }
  else {
    interval = Math.min(MAX_DAYS, Math.max(1, Math.round(next.stability * F.intervalModifier(clampRetention(retention)))));
    due = dueAtDayStart(now, interval, tz);
  }
  m.stability = next.stability; m.difficulty = next.difficulty;
  m.reps = (m.reps || 0) + 1;
  if (g === 1) { m.lapses = (m.lapses || 0) + (first ? 0 : 1); m.streak = 0; } else m.streak = (m.streak || 0) + 1;
  m.last_review = new Date(now).toISOString(); m.due_at = due.toISOString(); m.scheduler = SCHEDULER;
  if (kind === 'teachback' && score >= 0.8) m.explained_ok = true;
  if (kind === 'apply' && score >= 0.8) m.applied_ok = true;
  return { memory: m, rating: g, elapsed: t, retrievability: r, interval, due };
}

// Plain-English explanation of a schedule, for the concept page.
export function explainSchedule(mem, now = Date.now()) {
  if (!mem || !mem.last_review || !(mem.stability > 0)) return 'Not reviewed yet — it will be scheduled after your first answer.';
  const days = (now - Date.parse(mem.last_review)) / DAY;
  const r = Math.round(recall(+mem.stability, Math.floor(days)) * 100);
  const due = Date.parse(mem.due_at);
  const when = due <= now ? 'It’s due now' : `Next review ${new Date(due).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  return `${when}. Memory strength is about ${(+mem.stability).toFixed(1)} days (the point where recall drops to 90%), difficulty ${(+mem.difficulty).toFixed(1)} of 10, estimated chance of recalling it today ≈ ${r}%. Estimates, not certainties.`;
}

// ---------- mastery (Book Club design) ----------
export const LEVELS = ['', 'Not encountered', 'Introduced', 'Learning', 'Developing understanding', 'Strong understanding', 'Retained', 'Applied / demonstrated mastery'];
export const INDEPENDENT_GAP_HOURS = 8;
const ok = r => r.score >= 0.8;

// history: review rows {at, score, confidence, hinted, kind, elapsed_days?}; mem: memory row
export function mastery(mem, history = [], now = Date.now()) {
  if (!mem) return { level: 1, label: LEVELS[1], reasons: ['You haven’t studied this yet.'], next: 'Start a session to meet it.' };
  const h = [...history].filter(r => r && r.at && Number.isFinite(+r.score)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const reasons = [], wins = [];
  let prev = Date.parse(mem.first_seen || (h[0] && h[0].at) || now);
  for (const r of h) {
    const t = Date.parse(r.at);
    // independent = correct, no hint, and at least 8 hours after the last time you saw it
    if (ok(r) && !r.hinted && r.kind !== 'apply' && (t - prev) / 3600e3 >= INDEPENDENT_GAP_HOURS) wins.push(r);
    prev = t;
  }
  // longest wait before a successful independent recall (counting from the previous exposure)
  let delayedGap = 0; prev = Date.parse(mem.first_seen || (h[0] && h[0].at) || now);
  for (const r of h) { const t = Date.parse(r.at); if (ok(r) && !r.hinted) delayedGap = Math.max(delayedGap, (t - prev) / DAY); prev = t; }
  const anyWin = h.some(ok);
  const days = new Set(wins.map(r => r.at.slice(0, 10))).size;
  const latest = h[h.length - 1];
  const S = Number(mem.stability) || 0;
  const R = mem.last_review && S > 0 ? recall(S, (now - Date.parse(mem.last_review)) / DAY) : 0;
  const explained = h.some(r => r.kind === 'teachback' && r.score >= 0.8) || !!mem.explained_ok;
  const applied = h.some(r => r.kind === 'apply' && r.score >= 0.8) || !!mem.applied_ok;
  const recent = h.slice(-5);
  const confWrong = recent.filter(r => r.score < 0.5 && r.confidence === 3).length;

  let level = 2, next = 'Answer a question about it without looking.';
  reasons.push('You’ve been introduced to it.');
  if (anyWin) { level = 3; reasons.push(wins.length ? `Recalled it on your own ${wins.length} time${wins.length > 1 ? 's' : ''}.` : 'Answered correctly, but right after seeing it or with a hint — that’s a start, not yet proof it stuck.'); next = 'Recall it again on a later day.'; }
  if (wins.length >= 2 && days >= 2 && ok(latest)) { level = 4; reasons.push(`Recalled independently on ${days} different days.`); next = 'Keep recalling it as reviews come due; a week-plus memory strength moves it up.'; }
  if (wins.length >= 3 && days >= 3 && S >= 7 && ok(latest) && !confWrong) { level = 5; reasons.push(`Memory strength is about ${Math.round(S)} days.`); next = 'Recall it after a gap of three weeks or more.'; }
  if (level >= 5 && delayedGap >= 21) { level = 6; reasons.push(`Remembered after a ${Math.round(delayedGap)}-day gap.`); next = [!explained && 'explain it well in Teach It Back', !applied && 'apply it to a realistic scenario'].filter(Boolean).join(' and '); next = next ? `To show mastery: ${next}.` : ''; }
  if (level >= 6 && explained && applied) { level = 7; reasons.push('Explained it clearly and applied it to a scenario, after weeks of recall.'); next = 'Keep it in rotation; it will come back rarely.'; }

  if (latest && latest.score < 0.5 && latest.confidence === 3 && level > 3) { level = 3; reasons.push('Your last answer was confident but wrong — a sign of false familiarity, so it needs another check.'); next = 'Get it right on your next review.'; }
  else if (confWrong >= 2 && level > 4) { level = 4; reasons.push('Several recent answers were confident but wrong.'); }
  if (mem.last_review && S > 0 && R < 0.7 && level > 3) { level = 3; reasons.push(`It’s been a while — estimated recall is about ${Math.round(R * 100)}%, so it’s due for a check.`); next = 'Review it to confirm you still know it.'; }
  return { level, label: LEVELS[level], reasons, next, recall: R, independent: wins.length, explained, applied };
}

// Confidence vs. result, for the metacognition view.
export function calibration(rows) {
  const q = { sureRight: 0, unsureRight: 0, sureWrong: 0, unsureWrong: 0 };
  for (const r of rows) {
    if (![1, 2, 3].includes(r.confidence) || !Number.isFinite(+r.score)) continue;
    const right = r.score >= 0.8, sure = r.confidence === 3;
    q[(sure ? 'sure' : 'unsure') + (right ? 'Right' : 'Wrong')]++;
  }
  return q;
}

// Due cards, weakest first, with related concepts spread apart (interleaving) when there's a choice.
export function buildSession(cards, { now = Date.now(), max = 20 } = {}) {
  const due = cards.filter(c => c.memory && Date.parse(c.memory.due_at) <= now)
    .map(c => ({ ...c, r: c.memory.last_review && c.memory.stability > 0 ? recall(+c.memory.stability, (now - Date.parse(c.memory.last_review)) / DAY) : 0 }))
    .sort((a, b) => a.r - b.r).slice(0, max);
  const out = [], pool = [...due];
  while (pool.length) {
    const prev = out[out.length - 1];
    let i = pool.findIndex(c => !prev || (c.group || '') !== (prev.group || ''));
    if (i < 0) i = 0;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
