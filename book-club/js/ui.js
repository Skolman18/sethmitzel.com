// Small UI toolkit: safe HTML templating (everything interpolated is escaped unless wrapped in raw()),
// toasts, bottom sheets / dialogs, and a tiny markdown renderer for AI text.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(s);
const val = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : v === false || v == null ? '' : esc(v);
export function html(strings, ...vals) {
  let out = strings[0];
  vals.forEach((v, i) => { out += val(v) + strings[i + 1]; });
  return new Raw(out);
}
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function toast(msg, kind = '') {
  const t = document.createElement('div');
  t.className = 'bc-toast ' + kind; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, kind === 'error' ? 5200 : 2800);
}

// Opens a sheet (bottom sheet on phones, centered dialog on desktop). Returns { el, close }.
export function sheet(content, { wide = false, onClose } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'bc-sheet-wrap';
  wrap.innerHTML = `<div class="bc-sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><button class="bc-x" aria-label="Close">×</button><div class="bc-sheet-body">${val(content)}</div></div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('bc-noscroll');
  requestAnimationFrame(() => wrap.classList.add('in'));
  const close = () => { wrap.classList.remove('in'); document.body.classList.remove('bc-noscroll'); setTimeout(() => wrap.remove(), 220); onClose?.(); document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('.bc-x')) close(); });
  const first = wrap.querySelector('input,textarea,select');
  if (first && matchMedia('(pointer:fine)').matches) setTimeout(() => first.focus(), 50);
  return { el: wrap.querySelector('.bc-sheet-body'), close };
}

export function confirmBox(msg, yes = 'Delete') {
  return new Promise(res => {
    const s = sheet(html`<p class="bc-lead">${msg}</p><div class="bc-row end"><button class="bc-btn ghost" data-no>Cancel</button><button class="bc-btn danger" data-yes>${yes}</button></div>`, { onClose: () => res(false) });
    s.el.querySelector('[data-no]').onclick = () => { s.close(); };
    s.el.querySelector('[data-yes]').onclick = () => { res(true); s.close(); };
  });
}

// Minimal markdown: paragraphs, **bold**, *italic*, lists, headings, `code`. Input is escaped first.
export function md(text) {
  const lines = esc(text || '').split(/\n/);
  let out = '', list = null;
  const inline = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<i>$2</i>').replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const close = () => { if (list) { out += `</${list}>`; list = null; } };
  for (const l of lines) {
    const m = l.match(/^\s*([-*•]|\d+\.)\s+(.*)$/);
    if (m) { const t = /\d/.test(m[1]) ? 'ol' : 'ul'; if (list !== t) { close(); out += `<${t}>`; list = t; } out += `<li>${inline(m[2])}</li>`; continue; }
    close();
    const h = l.match(/^#{1,4}\s+(.*)$/);
    if (h) out += `<h4>${inline(h[1])}</h4>`;
    else if (l.trim()) out += `<p>${inline(l)}</p>`;
  }
  close();
  return raw(out);
}

export const fmtDate = d => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: new Date(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) : '';
export function relDays(d) {
  const days = Math.round((Date.parse(d) - Date.now()) / 86400000);
  if (days <= 0) return 'now';
  if (days === 1) return 'tomorrow';
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}
export const plural = (n, w, p = w + 's') => `${n} ${n === 1 ? w : p}`;

// Tiny inline icons (stroke, currentColor).
const I = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  shelf: '<path d="M3 20h18M3 4v16M21 4v16"/><path d="M6 19V9h3v10M10 19V7h3v12M14.5 19l2-10 3 .6-2 9.9"/>',
  books: '<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="M16 5l3.5-1 3 15.5-3.5 1z"/>',
  learn: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  library: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="10" cy="18" r="2.5"/><path d="M8 7l8 1M7.5 8l2 7.5M16.5 10l-5 6"/>',
  study: '<path d="M4 6h16v12H4z"/><path d="M8 10h8M8 14h5"/>',
  progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  moon: '<path d="M20 14A8 8 0 1110 4a6 6 0 0010 10z"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V17h5v-1.1c0-.8.4-1.5 1-2A6 6 0 0012 3z"/>',
  barcode: '<path d="M4 5v14M7 5v14M10 5v14M14 5v14M16 5v14M20 5v14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-3 2-4 2-7 1 1 2 2 3 3 0-2 0-4 0-6z"/>',
};
export const icon = (n, s = 20) => raw(`<svg class="bc-i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`);

// A book cover: the real image if it loads, otherwise a cloth-bound cover drawn in CSS.
const SHADES = ['#243B32', '#4a3426', '#2e3d52', '#5a2f2f', '#3d4a2f', '#302F2A'];
export function cover(b, size = '') {
  const shade = SHADES[[...String(b.title || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % SHADES.length];
  const fallback = html`<span class="bc-cover-cloth" style="background:${raw(shade)}"><b>${b.title}</b><small>${(b.authors || [])[0] || ''}</small></span>`;
  return html`<span class="bc-cover ${size}">${fallback}${safeImg(b.cover_url) ? html`<img class="bc-cover-img" src="${safeImg(b.cover_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`;
}

// Cover images: only https URLs. Broken or 1-pixel placeholder images are removed by one listener in app.js
// (no inline onerror/onload handlers, which the Content-Security-Policy blocks).
export function safeImg(u) {
  try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : null; } catch { return null; }
}
