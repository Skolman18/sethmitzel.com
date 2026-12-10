// In-memory copy of the learner's Book Club data plus helpers that save changes to the database.
import { db } from './api.js';
import * as SRS from './srs.js';

export const S = {
  loaded: false, username: '', books: [], chapters: [], concepts: [], memory: [], links: [], pathways: [], modules: [],
  notes: [], questions: [], pages: [], reviews: [], teachbacks: [], attempts: [], activity: [], prefs: {},
};

const TABLE_KEY = { concept_links: 'links', quiz_attempts: 'attempts' };
const keyOf = t => TABLE_KEY[t] || t;

const EMPTY = () => ({ loaded: false, cached: false, username: '', books: [], chapters: [], concepts: [], memory: [], links: [], pathways: [], modules: [],
  notes: [], questions: [], pages: [], reviews: [], teachbacks: [], attempts: [], activity: [], prefs: {} });
export function resetState() { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, EMPTY()); }

export async function load() {
  const d = await db.snapshot();
  Object.assign(S, d, { loaded: true, cached: false });
  S.prefs = d.prefs || {};
  writeCache(d);
  return S;
}

// Offline copy: one per account, versioned, read-only. Private writing (notes, teach-back transcripts and
// evaluations) is left out, so a shared or lost device holds as little as possible. Cleared on sign-out.
export const CACHE_VERSION = 2;
const cacheKey = user => `bc-cache:v${CACHE_VERSION}:${String(user || '').toLowerCase()}`;
export function cacheCopy(d) {
  const c = { ...d };
  delete c.notes; delete c.conversations;
  c.teachbacks = (d.teachbacks || []).map(t => ({ id: t.id, concept_id: t.concept_id, mode: t.mode, score: t.score, created_at: t.created_at, transcript: '', evaluation: t.evaluation?.overall_band ? { overall_band: t.evaluation.overall_band } : t.evaluation?.self ? { self: true } : null }));
  return c;
}
function writeCache(d) {
  try {
    const user = d.username || localStorage.getItem('pp-user');
    if (!user) return;
    localStorage.removeItem('bc-cache');            // version 1 copy, if any
    localStorage.setItem(cacheKey(user), JSON.stringify({ v: CACHE_VERSION, at: Date.now(), user, d: cacheCopy(d) }));
  } catch { /* full or off */ }
}
export function loadCached(user) {
  try {
    if (!user) return false;
    const c = JSON.parse(localStorage.getItem(cacheKey(user)) || 'null');
    if (c?.v === CACHE_VERSION && String(c.user).toLowerCase() === String(user).toLowerCase() && c.d) { resetState(); Object.assign(S, c.d, { notes: [], loaded: true, cached: true }); return true; }
  } catch { /* ignore */ }
  return false;
}
export function clearCache() {
  try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && (k === 'bc-cache' || k.startsWith('bc-cache:'))) localStorage.removeItem(k); } } catch { /* off */ }
}
const offline = () => { if (S.cached) throw new Error('You\u2019re offline — showing a saved copy, so changes can\u2019t be saved yet. Reconnect and reload.'); };

// Save rows and merge the returned copies into local state.
export async function save(table, rows) {
  offline();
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
  offline();
  ids = Array.isArray(ids) ? ids : [ids];
  await db.del(table, ids);
  const k = keyOf(table), pk = table === 'memory' ? 'concept_id' : 'id';
  S[k] = (S[k] || []).filter(x => !ids.includes(x[pk]));
}
export async function savePrefs(patch) {
  offline();
  S.prefs = { ...S.prefs, ...patch };
  await db.prefs(S.prefs);
}

// ---------- lookups ----------
export const book = id => S.books.find(b => b.id === id);
// Books you're studying (My Books). Owned-only books live in the Personal Library.
export const studyBooks = () => S.books.filter(b => b.studying !== false);
export const ownedBooks = () => S.books.filter(b => b.owned);
export const chapter = id => S.chapters.find(c => c.id === id);
export const concept = id => S.concepts.find(c => c.id === id);
export const memoryOf = id => S.memory.find(m => m.concept_id === id);
export const chaptersOf = bookId => S.chapters.filter(c => c.book_id === bookId).sort((a, b) => a.ord - b.ord);
export const conceptsOf = bookId => S.concepts.filter(c => c.book_id === bookId);
export const questionsOf = conceptId => S.questions.filter(q => q.concept_id === conceptId);
export const reviewsOf = conceptId => S.reviews.filter(r => r.concept_id === conceptId);
export const linksOf = conceptId => S.links.filter(l => l.a === conceptId || l.b === conceptId);
export const target = () => SRS.clampRetention(S.prefs.retention);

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

// ---------- input for today's plan (js/plan.js) ----------
export function planInput() {
  const qt = new Map();
  for (const q of S.questions) { if (!qt.has(q.concept_id)) qt.set(q.concept_id, []); qt.get(q.concept_id).push(q.type); }
  return {
    concepts: S.concepts.map(c => ({ id: c.id, name: c.name, in_review: c.in_review, group: c.chapter_id || c.book_id || c.pathway_id || '',
      group_name: book(c.book_id)?.title || S.pathways.find(p => p.id === c.pathway_id)?.title || '', qtypes: qt.get(c.id) || [] })),
    memory: S.memory, reviews: S.reviews, teachbacks: S.teachbacks, links: S.links, prefs: S.prefs,
  };
}

// ---------- recording an answer ----------
// The database does the whole thing in one transaction (bc_record_review): it checks the concept is yours,
// schedules it with FSRS-6, inserts the review and updates memory together — or does nothing.
// Local state changes only after the server confirms. Pass the same `key` to retry safely.
export const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2));

export async function record(conceptId, { score, confidence = null, hinted = false, kind = 'review', detail = null, key = newKey(), extra = null }) {
  offline();
  const r = await db.recordAnswer(conceptId, { score, confidence, hinted, kind, detail: detail || {}, key, extra });
  if (extra?.teachback && r.teachback_id && !S.teachbacks.some(t => t.id === r.teachback_id))
    S.teachbacks.push({ id: r.teachback_id, concept_id: conceptId, mode: extra.teachback.mode, transcript: extra.teachback.transcript, evaluation: extra.teachback.evaluation, score: score * 100, created_at: r.review.at });
  const mi = S.memory.findIndex(m => m.concept_id === conceptId);
  if (mi >= 0) S.memory[mi] = r.memory; else S.memory.push(r.memory);
  if (!S.reviews.some(x => x.id === r.review.id)) S.reviews.push(r.review);
  return { memory: r.memory, review: r.review, rating: r.rating, interval: +r.interval_days, retrievability: r.retrievability, duplicate: r.duplicate,
    level: SRS.mastery(r.memory, reviewsOf(conceptId)).level };
}

// Introducing new concepts: they enter the schedule and come back later in the same session.
export async function introduce(ids) {
  ids = (Array.isArray(ids) ? ids : [ids]).filter(id => !memoryOf(id));
  if (!ids.length) return [];
  offline();
  const rows = await db.introduce(ids);
  for (const m of rows) { const i = S.memory.findIndex(x => x.concept_id === m.concept_id); if (i >= 0) S.memory[i] = m; else S.memory.push(m); }
  return rows;
}

export async function logActivity(kind, minutes = 0, detail = null) {
  if (S.cached) return;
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
  return { strong: strong.slice(0, 40), struggling: weak.slice(0, 30), recent_teachback_gaps: lastTB, books: studyBooks().map(b => b.title).slice(0, 20) };
}

// ---------- streak-free consistency (no guilt): days studied in the last 7 and 30 ----------
export function studyDays(days = 7) {
  const since = Date.now() - days * SRS.DAY;
  const set = new Set([...S.reviews.map(r => r.at), ...S.activity.map(a => a.at)].filter(d => Date.parse(d) >= since).map(d => new Date(d).toDateString()));
  return set.size;
}
