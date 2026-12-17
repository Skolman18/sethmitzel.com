// Shared casino chrome: the top bar with the live balance, and small helpers.
import { Wallet, fmt } from './wallet.js';
import { soundOn, setSound, unlock } from './sound.js';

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

export function mountBar({ root = '../', title = '', sound = false } = {}) {
  const host = document.getElementById('casino-bar');
  const amt = el('b', { class: 'bal-amt', 'data-v': wallet.balance, text: fmt(wallet.balance) });
  const bar = el('div', { class: 'bar-in' },
    el('a', { class: 'bar-brand', href: root }, el('img', { class: 'bar-logo', src: root + 'icons/logo-mark.png', alt: '', width: 34, height: 34 }), el('span', {}, 'Mitzel ', el('em', {}, 'Casino'))),
    title ? el('span', { class: 'bar-title' }, title) : null,
    sound ? soundSwitch() : null,
    el('a', { class: 'bar-bal', href: root + '#cage', title: 'Your bankroll' },
      el('span', { class: 'chip-dot', 'aria-hidden': 'true' }), amt, el('small', {}, 'chips')),
  );
  host.append(bar);
  wallet.onChange((s) => tween(amt, s.balance));
  return { amt };
}

// Speaker button: turns game sounds on and off (remembered in this browser).
function soundSwitch() {
  const b = el('button', { type: 'button', class: 'bar-sound', 'aria-label': 'Sound', 'aria-pressed': soundOn() ? 'true' : 'false', title: 'Sound on or off' });
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none"/>'
    + '<path class="waves" d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11"/>'
    + '<path class="cross" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    setSound(on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) unlock();
    toast(on ? 'Sound on.' : 'Sound off.');
  });
  return b;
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
