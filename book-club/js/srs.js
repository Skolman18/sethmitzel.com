// Book Club memory engine: spaced repetition + mastery levels.
//
// Model (a simplified, transparent version of FSRS, the open-source scheduler used by Anki):
//   stability S  = days until the chance of recalling drops to ~90%
//   difficulty D = 1 (easy) .. 10 (hard), learned from your answers
//   recall chance after t days: R(t) = (1 + 19/81 * t / S) ^ -0.5   (R = 0.9 when t = S)
// After each attempt we turn your score (0..1), confidence (1..3) and whether you used a hint into a
// grade, then grow S on success (more growth when the concept was harder to retrieve — the spacing
// effect) or shrink it on a miss. The next review is set for when R falls to your target retention.
// Nothing here claims to predict memory perfectly; it is a reasonable, tested default.

export const DAY = 86400000;
const F = 19 / 81, C = -0.5;
export const INITIAL_S = { again: 0.25, hard: 1, good: 2.5, easy: 6 };
export const MAX_DAYS = 730;

export function recall(S, days) {
  if (!S || S <= 0) return 0;
  return Math.pow(1 + F * Math.max(0, days) / S, C);
}

// Days until recall chance falls to `target` (0.7–0.97).
export function intervalFor(S, target = 0.9) {
  const t = Math.min(0.97, Math.max(0.7, target));
  return (S / F) * (Math.pow(t, 1 / C) - 1);
}

// score: 0..1, confidence: 1 (guessing) 2 (unsure) 3 (sure), hinted: used a hint first
export function gradeOf(score, confidence = 2, hinted = false) {
  if (score < 0.5) return 'again';
  if (score < 0.75 || hinted) return 'hard';
  if (score >= 0.95 && confidence === 3) return 'easy';
  return 'good';
}

export function newMemory(conceptId, now = Date.now()) {
  return { concept_id: conceptId, due_at: new Date(now).toISOString(), stability: 0, difficulty: 5,
    reps: 0, lapses: 0, streak: 0, last_review: null, first_seen: new Date(now).toISOString(),
    explained_ok: false, applied_ok: false, level: 2 };
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// Returns { memory, interval, grade, before } — a new memory object (the input is not changed).
export function review(mem, { score, confidence = 2, hinted = false, kind = 'review', now = Date.now(), target = 0.9 }) {
  const m = { ...mem };
  const grade = gradeOf(score, confidence, hinted);
  const last = m.last_review ? Date.parse(m.last_review) : null;
  const elapsed = last ? (now - last) / DAY : 0;
  const S0 = Number(m.stability) || 0;
  const R = S0 > 0 ? recall(S0, elapsed) : 0;
  const confidentWrong = grade === 'again' && confidence === 3;

  let D = Number(m.difficulty) || 5;
  D += { again: 1, hard: 0.4, good: -0.15, easy: -0.5 }[grade] + (confidentWrong ? 0.6 : 0);
  D = clamp(D, 1, 10);

  let S;
  if (S0 <= 0) {
    S = INITIAL_S[grade];
  } else if (grade === 'again') {
    S = Math.max(0.25, S0 * 0.3);
  } else {
    const gf = { hard: 0.5, good: 1, easy: 1.6 }[grade];
    const spacing = (1 - R) * 3 + 0.5;          // reviewing after more forgetting builds more
    S = S0 * (1 + 2.2 * ((11 - D) / 10) * spacing * gf);
    if (grade === 'hard') S = Math.max(S, S0 * 1.1);
  }
  S = clamp(S, 0.25, MAX_DAYS);

  let interval;
  if (grade === 'again') interval = 10 / 1440;                 // back later this session (10 min)
  else if (m.reps === 0 && grade === 'hard') interval = 1;      // tomorrow
  else interval = clamp(intervalFor(S, target), 1, MAX_DAYS);

  m.stability = +S.toFixed(3);
  m.difficulty = +D.toFixed(2);
  m.reps = (m.reps || 0) + 1;
  if (grade === 'again') { m.lapses = (m.lapses || 0) + 1; m.streak = 0; } else m.streak = (m.streak || 0) + 1;
  m.last_review = new Date(now).toISOString();
  m.due_at = new Date(now + interval * DAY).toISOString();
  if (kind === 'teachback' && score >= 0.8) m.explained_ok = true;
  if (kind === 'apply' && score >= 0.8) m.applied_ok = true;
  return { memory: m, interval, grade, before: S0, retrievability: R };
}

// Mastery levels 1–7 with the reasons, from the full answer history of one concept.
export const LEVELS = ['', 'Not encountered', 'Introduced', 'Learning', 'Developing understanding', 'Strong understanding', 'Retained', 'Applied / demonstrated mastery'];

export function mastery(mem, history = [], now = Date.now()) {
  const reasons = [];
  if (!mem) return { level: 1, label: LEVELS[1], reasons: ['Not studied yet.'] };
  const h = [...history].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const wins = h.filter(r => r.score >= 0.75);
  const days = new Set(wins.map(r => new Date(r.at).toISOString().slice(0, 10)));
  const latest = h[h.length - 1];
  let gap = 0;   // longest wait between two successful recalls, in days
  for (let i = 1; i < wins.length; i++) gap = Math.max(gap, (Date.parse(wins[i].at) - Date.parse(wins[i - 1].at)) / DAY);
  const S = Number(mem.stability) || 0;
  const R = mem.last_review ? recall(S, (now - Date.parse(mem.last_review)) / DAY) : 0;

  let level = 2;
  reasons.push('You have met this concept.');
  if (wins.length >= 1) { level = 3; reasons.push(`Recalled correctly ${wins.length} time${wins.length > 1 ? 's' : ''}.`); }
  if (wins.length >= 2 && days.size >= 2 && latest && latest.score >= 0.75) { level = 4; reasons.push(`Correct on ${days.size} different days.`); }
  if (wins.length >= 3 && days.size >= 3 && S >= 7 && latest.score >= 0.75) { level = 5; reasons.push('Memory strength is a week or more.'); }
  if (level >= 5 && wins.length >= 4 && gap >= 21) { level = 6; reasons.push(`Remembered after a ${Math.round(gap)}-day gap.`); }
  if (level >= 6 && mem.explained_ok && mem.applied_ok) { level = 7; reasons.push('Explained it well in Teach It Back and applied it to a scenario.'); }
  else if (level >= 6) reasons.push('For mastery: ' + [!mem.explained_ok && 'explain it in Teach It Back', !mem.applied_ok && 'answer an application question'].filter(Boolean).join(' and ') + '.');

  if (latest && latest.score < 0.5 && latest.confidence === 3 && level > 3) {
    level = 3; reasons.push('Your last answer was confident but wrong, so this needs another check.');
  }
  if (mem.last_review && R < 0.7 && level > 3) {
    level = 3; reasons.push(`It has been a while — estimated recall is about ${Math.round(R * 100)}%, so it's due for a check.`);
  }
  return { level, label: LEVELS[level], reasons, recall: R };
}

// Confidence vs. result, for the metacognition view.
export function calibration(rows) {
  const q = { sureRight: 0, unsureRight: 0, sureWrong: 0, unsureWrong: 0 };
  for (const r of rows) {
    if (!r.confidence) continue;
    const right = r.score >= 0.75, sure = r.confidence === 3;
    q[(sure ? 'sure' : 'unsure') + (right ? 'Right' : 'Wrong')]++;
  }
  return q;
}

// Order of a review session: overdue first (lowest recall), with related concepts spread out
// (interleaving) so two cards on the same chapter are not back to back when there is a choice.
export function buildSession(cards, { now = Date.now(), max = 20 } = {}) {
  const due = cards.filter(c => c.memory && Date.parse(c.memory.due_at) <= now)
    .map(c => ({ ...c, r: c.memory.last_review ? recall(+c.memory.stability, (now - Date.parse(c.memory.last_review)) / DAY) : 0 }))
    .sort((a, b) => a.r - b.r).slice(0, max);
  const out = [];
  const pool = [...due];
  while (pool.length) {
    const prev = out[out.length - 1];
    let i = pool.findIndex(c => !prev || (c.group || '') !== (prev.group || ''));
    if (i < 0) i = 0;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
