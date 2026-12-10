import assert from 'node:assert/strict';
import { describe, test } from './harness.mjs';

// minimal browser storage for store.js
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const api = await import('../js/api.js');
const store = await import('../js/store.js');

const snap = user => ({ username: user, books: [{ id: 'b1', title: 'Book' }], concepts: [{ id: 'c1' }], memory: [], reviews: [], links: [],
  notes: [{ id: 'n1', body: 'private note' }], conversations: [{ id: 'x' }],
  teachbacks: [{ id: 't1', concept_id: 'c1', mode: 'teach', transcript: 'my private explanation', evaluation: { overall_band: 'solid', understood: ['secret'] }, score: 85, created_at: '2026-12-01' }], prefs: {} });

describe('Offline copy (store.js)');
test('private writing is left out of the offline copy', () => {
  const c = store.cacheCopy(snap('seth'));
  assert.equal(c.notes, undefined); assert.equal(c.conversations, undefined);
  assert.equal(c.teachbacks[0].transcript, ''); assert.deepEqual(c.teachbacks[0].evaluation, { overall_band: 'solid' });
  assert.equal(c.books.length, 1);
});
test('one copy per account; another account cannot load it', async () => {
  mem.clear(); mem.set('bc-cache', '{"old":true}');
  api.db.snapshot = async () => snap('seth');
  await store.load();
  assert.ok(!mem.has('bc-cache'), 'old unversioned copy removed');
  assert.ok([...mem.keys()].some(k => k === `bc-cache:v${store.CACHE_VERSION}:seth`));
  assert.equal(store.loadCached('someone_else'), false);
  assert.equal(store.loadCached('Seth'), true);
  assert.equal(store.S.cached, true); assert.deepEqual(store.S.notes, []);
});
test('loading fresh data clears the offline flag (writes allowed again)', async () => {
  await store.load(); assert.equal(store.S.cached, false);
});
test('writes are refused while showing the offline copy', async () => {
  store.loadCached('seth');
  await assert.rejects(store.save('notes', { body: 'x' }), /offline/);
  await assert.rejects(store.record('c1', { score: 1 }), /offline/);
  await assert.rejects(store.remove('notes', 'n1'), /offline/);
});
test('sign-out clears every cached copy and the in-memory state', () => {
  mem.set('bc-cache:v1:other', 'x'); mem.set('pp-token', 'keep-me-for-other-tools');
  store.clearCache(); store.resetState();
  assert.ok(![...mem.keys()].some(k => k.startsWith('bc-cache')));
  assert.ok(mem.has('pp-token'), 'only Book Club data is removed here');
  assert.equal(store.S.books.length, 0); assert.equal(store.S.loaded, false);
});
