// In-memory copy of the learner's Book Club data plus helpers that save changes to the database.
import { db } from './api.js';
import * as SRS from './srs.js';

export const S = {
  loaded: false, username: '', books: [], chapters: [], concepts: [], memory: [], links: [], pathways: [], modules: [],
  notes: [], questions: [], pages: [], reviews: [], teachbacks: [], attempts: [], activity: [], prefs: {},
};

const TABLE_KEY = { concept_links: 'links', quiz_attempts: 'attempts' };
const keyOf = t => TABLE_KEY[t] || t;

export async function load() {
  const d = await db.snapshot();
  Object.assign(S, d, { loaded: true });
  S.prefs = d.prefs || {};
  try { localStorage.setItem('bc-cache', JSON.stringify({ at: Date.now(), d })); } catch { /* full or off */ }
  return S;
}
export function loadCached() {
  try {
    const c = JSON.parse(localStorage.getItem('bc-cache') || 'null');
    if (c?.d) { Object.assign(S, c.d, { loaded: true, cached: true }); return true; }
  } catch { /* ignore */ }
  return false;
}

// Save rows and merge the returned copies into local state.
export async function save(table, rows) {
  const out = await db.save(table, rows);
  const k = keyOf(table), pk = table === 'memory' ? 'concept_id' : 'id';
  if (!S[k]) S[k] = [];
  for (const r of out) {
    const i = S[k].findIndex(x => x[pk] === r[pk]);
    if (i >= 0) S[k][i] = r; else S[k].push(r);
  }
  return out;
}
export async function remove(table, ids) {
  ids = Array.isArray(ids) ? ids : [ids];
  await db.del(table, ids);
  const k = keyOf(table), pk = table === 'memory' ? 'concept_id' : 'id';
  S[k] = (S[k] || []).filter(x => !ids.includes(x[pk]));
}
export async function savePrefs(patch) {
  S.prefs = { ...S.prefs, ...patch };
  await db.prefs(S.prefs);
}

// ---------- lookups ----------
export const book = id => S.books.find(b => b.id === id);
export const chapter = id => S.chapters.find(c => c.id === id);
export const concept = id => S.concepts.find(c => c.id === id);
export const memoryOf = id => S.memory.find(m => m.concept_id === id);
export const chaptersOf = bookId => S.chapters.filter(c => c.book_id === bookId).sort((a, b) => a.ord - b.ord);
export const conceptsOf = bookId => S.concepts.filter(c => c.book_id === bookId);
export const questionsOf = conceptId => S.questions.filter(q => q.concept_id === conceptId);
export const reviewsOf = conceptId => S.reviews.filter(r => r.concept_id === conceptId);
export const linksOf = conceptId => S.links.filter(l => l.a === conceptId || l.b === conceptId);
export const target = () => Number(S.prefs.retention) || 0.9;

export function masteryOf(c) {
  const m = memoryOf(c.id);
  return SRS.mastery(m, reviewsOf(c.id));
}

export function chapterForPage(bookId, page) {
  if (!page) return null;
  return chaptersOf(bookId).find(c => c.start_page && page >= c.start_page && (!c.end_page || page <= c.end_page)) || null;
}

export function dueCards(now = Date.now()) {
  return S.concepts.filter(c => c.in_review).map(c => ({ ...c, memory: memoryOf(c.id), group: c.chapter_id || c.book_id || c.pathway_id }))
    .filter(c => c.memory && Date.parse(c.memory.due_at) <= now);
}
export function newConcepts() {
  return S.concepts.filter(c => c.in_review && !memoryOf(c.id) && questionsOf(c.id).length);
}

// ---------- recording an answer: review history + scheduler + mastery ----------
export async function record(conceptId, { score, confidence = null, hinted = false, kind = 'review', detail = null }) {
  const now = Date.now();
  const mem = memoryOf(conceptId) || SRS.newMemory(conceptId, now);
  const r = SRS.review(mem, { score, confidence: confidence || 2, hinted, kind, now, target: target() });
  await save('reviews', { concept_id: conceptId, score, confidence, hinted, kind, interval_before: r.before, interval_after: +r.interval.toFixed(3), detail });
  const lvl = SRS.mastery(r.memory, reviewsOf(conceptId), now).level;
  await save('memory', { ...r.memory, level: lvl });
  return { ...r, level: lvl };
}

// Introducing a new concept: it enters the schedule and comes back later in the same session.
export async function introduce(conceptId) {
  if (memoryOf(conceptId)) return;
  const m = SRS.newMemory(conceptId);
  m.due_at = new Date(Date.now() + 5 * 60000).toISOString();
  await save('memory', m);
}

export async function logActivity(kind, minutes = 0, detail = null) {
  try { await save('activity', { kind, minutes: Math.round(minutes * 10) / 10, detail }); } catch { /* not critical */ }
}

// ---------- context sent to the AI so it is not a new chatbot every time ----------
export function learnerContext(bookId = null) {
  const cs = S.concepts.filter(c => !bookId || c.book_id === bookId);
  const strong = [], weak = [];
  for (const c of cs) {
    const ms = masteryOf(c);
    if (ms.level >= 5) strong.push(c.name);
    else if (reviewsOf(c.id).some(r => r.score < 0.5)) weak.push(c.name);
  }
  const lastTB = S.teachbacks.slice(-3).map(t => ({ concept: concept(t.concept_id)?.name, gaps: t.evaluation?.gaps }));
  return { strong: strong.slice(0, 40), struggling: weak.slice(0, 30), recent_teachback_gaps: lastTB, books: S.books.map(b => b.title).slice(0, 20) };
}

// ---------- streak-free consistency (no guilt): days studied in the last 7 and 30 ----------
export function studyDays(days = 7) {
  const since = Date.now() - days * SRS.DAY;
  const set = new Set([...S.reviews.map(r => r.at), ...S.activity.map(a => a.at)].filter(d => Date.parse(d) >= since).map(d => new Date(d).toDateString()));
  return set.size;
}
