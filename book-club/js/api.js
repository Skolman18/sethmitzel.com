// Talking to the database (Supabase RPC functions bc_*) and the AI service (edge function book-club-ai).
// Sign-in is shared with the site's other tools (same username + password, same saved session).

const BASE = 'https://yrkwfjhmlueelbqxveqo.supabase.co';
const KEY = 'sb_publishable_Jx1K4mdzIDw4Wn8odLGXLw_caAsZb3f';   // public key; the database functions decide what it can do

export const auth = {
  get token() { try { return localStorage.getItem('pp-token'); } catch { return null; } },
  get user() { try { return localStorage.getItem('pp-user'); } catch { return null; } },
  set(token, user) { try { localStorage.setItem('pp-token', token); localStorage.setItem('pp-user', user); } catch { /* storage off */ } },
  clear() { try { localStorage.removeItem('pp-token'); localStorage.removeItem('pp-user'); } catch { /* storage off */ } },
};

let onSignedOut = () => {};
export function whenSignedOut(fn) { onSignedOut = fn; }

export async function rpc(fn, args, { timeout = 30000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  let r;
  try {
    r = await fetch(`${BASE}/rest/v1/rpc/${fn}`, {
      method: 'POST', signal: ctl.signal,
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'The server took too long. Check your connection and try again.' : 'Could not reach the server. Check your connection.');
  } finally { clearTimeout(t); }
  const txt = await r.text();
  let body = null;
  try { body = txt ? JSON.parse(txt) : null; } catch { /* not json */ }
  if (!r.ok) {
    const msg = body?.message || 'Something went wrong. Try again.';
    if (/Signed out/.test(msg)) { auth.clear(); onSignedOut(); }
    throw new Error(msg.replace(/^.*?:\s*(Not found.*)$/, '$1'));
  }
  if (body && body.error) throw new Error(body.error);
  return body;
}

const tok = () => auth.token;
export const db = {
  login: (u, p) => rpc('pp_login', { p_username: u, p_password: p }),
  signup: (u, p) => rpc('pp_signup', { p_username: u, p_password: p }),
  logout: () => rpc('pp_logout', { p_token: tok() }).catch(() => {}),
  snapshot: () => rpc('bc_snapshot', { p_token: tok() }),
  list: (table, filter = {}, limit = 2000) => rpc('bc_list', { p_token: tok(), p_table: table, p_filter: filter, p_limit: limit }),
  save: (table, rows) => rpc('bc_save', { p_token: tok(), p_table: table, p_rows: Array.isArray(rows) ? rows : [rows] }),
  del: (table, ids) => rpc('bc_delete', { p_token: tok(), p_table: table, p_ids: Array.isArray(ids) ? ids : [ids] }),
  prefs: data => rpc('bc_save_prefs', { p_token: tok(), p_data: data }),
  // One atomic call: validates, schedules with FSRS-6 and saves review + memory together. Safe to retry with the same key.
  // extra: { quiz_response: {...} } or { teachback: {...} } — saved in the same transaction as the review.
  recordAnswer: (conceptId, { score, confidence = null, hinted = false, kind = 'review', detail = {}, key, extra = null }) =>
    rpc('bc_record_answer', { p_token: tok(), p_concept: conceptId, p_score: score, p_confidence: confidence, p_hinted: !!hinted, p_kind: kind, p_detail: detail || {}, p_client_key: key, p_extra: extra }),
  startQuiz: ({ title, kind, book = null, pathway = null, questionIds = [] }) =>
    rpc('bc_start_quiz', { p_token: tok(), p_title: title, p_kind: kind, p_book: book, p_pathway: pathway, p_question_ids: questionIds }),
  introduce: ids => rpc('bc_introduce', { p_token: tok(), p_ids: ids }),
  pageText: (book, chapter = null) => rpc('bc_page_text', { p_token: tok(), p_book: book, p_chapter: chapter }),
  exportAll: () => rpc('bc_export', { p_token: tok() }, { timeout: 60000 }),
  deleteEverything: confirm => rpc('bc_delete_everything', { p_token: tok(), p_confirm: confirm }),
};

// ---------- AI ----------
export const aiState = { ready: null, provider: null, checked: false };

export async function aiStatus() {
  if (aiState.checked) return aiState;
  try {
    const r = await fetch(`${BASE}/functions/v1/book-club-ai`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify({ task: 'status' }) });
    const d = await r.json();
    Object.assign(aiState, { ready: !!d.ready, provider: d.provider, web: !!d.web, checked: true });
  } catch { Object.assign(aiState, { ready: false, checked: true, offline: true }); }
  return aiState;
}

export class AIUnavailable extends Error {}

export async function ai(task, input, { timeout = 120000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  let r;
  try {
    r = await fetch(`${BASE}/functions/v1/book-club-ai`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify({ token: tok(), task, input }),
    });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'The AI took too long. Try a smaller piece.' : 'Could not reach the AI service.');
  } finally { clearTimeout(t); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 503 && d.setup) { aiState.ready = false; throw new AIUnavailable('AI is not set up yet.'); }
  if (!r.ok || d.error) throw new Error(d.error || 'AI request failed.');
  return d;
}

// ---------- book metadata (Open Library: free, no key) ----------
export async function searchBooks(q) {
  const isbn = q.replace(/[^0-9Xx]/g, '');
  const url = (isbn.length === 10 || isbn.length === 13)
    ? `https://openlibrary.org/search.json?isbn=${isbn}&limit=5&fields=key,title,subtitle,author_name,first_publish_year,isbn,publisher,number_of_pages_median,cover_i,subject`
    : `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=8&fields=key,title,subtitle,author_name,first_publish_year,isbn,publisher,number_of_pages_median,cover_i,subject`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('Book search is not responding. You can still add the book by hand.');
  const d = await r.json();
  return (d.docs || []).map(x => ({
    title: x.title, subtitle: x.subtitle || null, authors: x.author_name || [],
    pub_year: x.first_publish_year || null,
    isbn: (x.isbn || []).find(i => i.length === 13) || (x.isbn || [])[0] || (isbn || null),
    publisher: (x.publisher || [])[0] || null, total_pages: x.number_of_pages_median || null,
    cover_url: x.cover_i ? `https://covers.openlibrary.org/b/id/${x.cover_i}-L.jpg` : null,
    subjects: (x.subject || []).slice(0, 4),
  }));
}
