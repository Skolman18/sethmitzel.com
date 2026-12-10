// Pieces shared by several views.
import { html, raw, icon, esc, toast, md } from '../ui.js';
import { aiStatus, aiState, AIUnavailable } from '../api.js';
import { S, masteryOf, memoryOf, book, chapter } from '../store.js';
import { refStatus, CITE_LABEL } from '../sources.js';

export const SRC = {
  book: ['src-book', 'From your pages'],
  ai_from_pages: ['src-ai', 'AI, from your pages'],
  ai_general: ['src-ai', 'Claude-written, not from your pages'],
  research: ['src-out', 'Outside the book'],
  me: ['src-me', 'Your note'],
  starter: ['src-ai', 'Starter question'],
  ai: ['src-ai', 'AI-written'],
};
export const srcTag = k => { const [c, l] = SRC[k] || SRC.me; return html`<span class="bc-tag ${c}">${l}</span>`; };

export const LEVEL_COLORS = ['', '#ece6d8', '#d9d2c2', '#c9b27f', '#a5ad99', '#6e8a74', '#3d6450', '#243B32'];
export const LEVEL_SHORT = ['', 'Not met', 'Introduced', 'Learning', 'Developing', 'Strong', 'Retained', 'Mastered'];

export function levelBar(concepts) {
  const n = concepts.length || 1;
  const counts = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const c of concepts) counts[memoryOf(c.id) ? masteryOf(c).level : 2]++;
  return html`<div class="bc-levels" role="img" aria-label="Mastery levels">${counts.map((k, i) => k && i >= 2 ? html`<i class="l${i}" style="width:${(k / n * 100).toFixed(2)}%"></i>` : '')}</div>
  <div class="bc-legend">${[2, 3, 4, 5, 6, 7].map(i => counts[i] ? html`<span style="--c:${raw(LEVEL_COLORS[i])}">${LEVEL_SHORT[i]} ${counts[i]}</span>` : '')}</div>`;
}

export function conceptItem(c, { showBook = false } = {}) {
  const ms = memoryOf(c.id) ? masteryOf(c) : { level: 2, label: 'Introduced' };
  const b = showBook && c.book_id ? book(c.book_id) : null;
  const ch = c.chapter_id ? chapter(c.chapter_id) : null;
  return html`<li><a class="bc-item" href="#/concept/${c.id}">
    <span class="bc-dot" style="background:${raw(LEVEL_COLORS[ms.level])}" title="${ms.label}"></span>
    <span class="grow"><b>${c.name}</b><small>${[c.kind !== 'concept' ? c.kind : '', b?.title, ch ? (ch.label || ch.title) : '', c.page_ref].filter(Boolean).join(' · ') || (c.definition || '').slice(0, 90)}</small></span>
    <span class="bc-tag lvl">${LEVEL_SHORT[ms.level]}</span></a></li>`;
}

// Shows a clear message (instead of a fake result) when the AI service is not configured.
export async function aiReady(el) {
  const st = await aiStatus();
  if (st.ready) return true;
  if (el) el.innerHTML = String(aiSetupNote());
  return false;
}
export function aiSetupNote() {
  return html`<div class="bc-note"><b>This part uses AI, and it isn't switched on yet.</b> Everything else works without it — scanning and reading pages, your notes, starter questions, self-graded quizzes, spaced review and progress.
  To turn it on, add an <code>ANTHROPIC_API_KEY</code> secret to the <code>book-club-ai</code> function in Supabase (details in <a href="#/settings">Settings</a>).</div>`;
}

export async function withBusy(btn, label, fn) {
  const old = btn?.innerHTML;
  if (btn) { btn.disabled = true; btn.innerHTML = `<span class="bc-spin"></span> ${esc(label)}`; }
  try { return await fn(); }
  catch (e) {
    if (e instanceof AIUnavailable) toast('AI is not set up yet — see Settings.', 'error');
    else toast(e.message || 'Something went wrong.', 'error');
    throw e;
  } finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
}

export const back = (href, label) => html`<a class="bc-btn quiet small" href="${href}">${icon('back', 16)} ${label}</a>`;
export const loading = (t = 'Working…') => html`<div class="bc-loading"><span class="bc-spin"></span> ${t}</div>`;

// Page text with [p. N] markers so the AI can only cite pages you actually scanned.
export function pagesToSource(pages) {
  return pages.filter(p => p.body).map(p => `[p. ${p.page_number ?? '?'}]\n${p.body}`).join('\n\n');
}

export function bookTitleShort(b) { return b ? b.title : ''; }
export { aiState };

// A small badge saying whether a page reference is checked against a confirmed scan.
export function citeBadge(status, ref = '') {
  const cls = { verified: 'cite-ok', unverified: 'cite-warn', outside: 'cite-out', none: 'cite-none' }[status] || 'cite-none';
  const word = { verified: 'verified', unverified: 'not verified', outside: 'outside the book', none: 'no source' }[status] || 'no source';
  return html`<span class="bc-cite ${cls}" title="${CITE_LABEL[status] || ''}">${ref ? `p. ${ref} · ` : ''}${word}</span>`;
}

// Markdown text with every "(p. N)" marked verified / not verified against the confirmed pages.
// md() escapes the text first, so the only thing replaced here is the page number we matched.
export function mdCited(text, verified) {
  const h = String(md(text));
  return raw(h.replace(/\((?:pp?\.|page|pages)\s*(\d{1,5}(?:\s*[-–—]\s*\d{1,5})?)\)/gi, (_, ref) => {
    const st = refStatus(ref, verified);
    return `<span class="bc-cite ${st === 'verified' ? 'cite-ok' : 'cite-warn'}" title="${CITE_LABEL[st]}">p. ${ref.replace(/[^\d–—-]/g, '')}${st === 'verified' ? ' ✓' : ' · not verified'}</span>`;
  }));
}
