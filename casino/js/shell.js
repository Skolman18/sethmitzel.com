// Shared casino chrome: the top bar with the live balance, and small helpers.
import { Wallet, fmt } from './wallet.js';

export const wallet = new Wallet();
window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('mitzel-casino:wallet')) wallet.reload(); });

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(k));
  return n;
}

// Count a number up or down to its new value.
export function tween(node, to, ms = 600) {
  const from = Number(node.dataset.v ?? to);
  node.dataset.v = to;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { node.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 4);
    node.textContent = fmt(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function mountBar({ root = '../', title = '' } = {}) {
  const host = document.getElementById('casino-bar');
  const amt = el('b', { class: 'bal-amt', 'data-v': wallet.balance, text: fmt(wallet.balance) });
  const bar = el('div', { class: 'bar-in' },
    el('a', { class: 'bar-brand', href: root }, el('img', { class: 'bar-logo', src: root + 'icons/logo-mark.png', alt: '', width: 34, height: 34 }), el('span', {}, 'Mitzel ', el('em', {}, 'Casino'))),
    title ? el('span', { class: 'bar-title' }, title) : null,
    el('a', { class: 'bar-bal', href: root + '#cage', title: 'Your bankroll' },
      el('span', { class: 'chip-dot', 'aria-hidden': 'true' }), amt, el('small', {}, 'chips')),
  );
  host.append(bar);
  wallet.onChange((s) => tween(amt, s.balance));
  return { amt };
}

let toastTimer;
export function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = el('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}

export { fmt };
