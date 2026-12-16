import { mountBar, wallet, el, fmt, tween, toast } from './shell.js';
import { GAMES } from './games.js';
import { REFILL_BELOW, REFILL_TO, START_BALANCE } from './wallet.js';
import { WHEEL, color } from '../roulette/engine.js';
import { BOARD } from '../lineup/engine.js';

mountBar({ root: './' });
const $ = (id) => document.getElementById(id);

// ---------- marquee sunburst ----------
(() => {
  const s = $('sunburst');
  const rays = 36;
  let d = '';
  for (let i = 0; i < rays; i++) {
    if (i % 2) continue;
    const a0 = Math.PI + (i / rays) * Math.PI, a1 = Math.PI + ((i + 1) / rays) * Math.PI;
    d += `M0 0 L${Math.cos(a0) * 900} ${Math.sin(a0) * 900} L${Math.cos(a1) * 900} ${Math.sin(a1) * 900} Z `;
  }
  s.innerHTML = `<path d="${d}" fill="currentColor"/>` +
    [140, 210, 290].map((r) => `<path d="M${-r} 0 A${r} ${r} 0 0 1 ${r} 0" fill="none" stroke="currentColor" stroke-width="1.2"/>`).join('');
})();

// ---------- table previews ----------
function wheelArt() {
  const stops = WHEEL.map((n, i) => {
    const c = color(n) === 'green' ? 'oklch(0.5 0.13 155)' : color(n) === 'red' ? 'oklch(0.48 0.17 25)' : 'oklch(0.2 0.015 250)';
    return `${c} ${(i / WHEEL.length) * 360}deg ${((i + 1) / WHEEL.length) * 360}deg`;
  }).join(',');
  const w = el('div', { class: 'art-wheel', 'aria-hidden': 'true' }, el('div', { class: 'aw-ring' }), el('div', { class: 'aw-hub' }), el('div', { class: 'aw-ball' }));
  w.querySelector('.aw-ring').style.background = `conic-gradient(from ${-180 / WHEEL.length}deg, ${stops})`;
  return w;
}
function boardArt() {
  const g = el('div', { class: 'art-board', 'aria-hidden': 'true' });
  const chips = { 12: 'P', 23: 'P', 34: 'P', 45: 'P', 15: 'H', 16: 'H', 27: 'H', 38: 'H', 21: 'P', 41: 'H' };
  for (let r = 1; r < 6; r++) for (let c = 1; c < 9; c++) {
    const i = r * 10 + c, card = BOARD[i];
    const red = /[HD]$/.test(card);
    const glyph = { S: '\u2660\uFE0E', H: '\u2665\uFE0E', D: '\u2666\uFE0E', C: '\u2663\uFE0E' }[card.slice(-1)];
    g.append(el('span', { class: 'ab' + (red ? ' red' : '') + (chips[i] ? ' c' + chips[i] : '') }, el('i', {}, card.slice(0, -1)), el('b', { class: 'suit' }, glyph)));
  }
  return g;
}
const ART = { roulette: wheelArt, lineup: boardArt };

const tables = $('tables');
GAMES.filter((g) => g.status === 'open').forEach((g, k) => {
  const stats = wallet.state.games[g.id];
  tables.append(el('a', { class: 'table t-' + g.id, href: g.href },
    el('div', { class: 'table-art' }, ART[g.id] ? ART[g.id]() : null),
    el('div', { class: 'table-text' },
      el('p', { class: 'table-kind' }, g.kind),
      el('h3', {}, g.name),
      el('p', { class: 'table-blurb' }, g.blurb),
      el('dl', { class: 'table-facts' },
        el('div', {}, el('dt', {}, 'Limits'), el('dd', {}, g.limits)),
        el('div', {}, el('dt', {}, 'Odds'), el('dd', {}, g.odds)),
        stats ? el('div', {}, el('dt', {}, 'Your rounds'), el('dd', {}, fmt(stats.rounds))) : null),
      el('span', { class: 'table-go' }, 'Take a seat'))));
});
const soon = GAMES.filter((g) => g.status === 'soon');
if (soon.length) {
  $('soon').append(el('p', { class: 'soon-h' }, 'Tables being set up'),
    el('ul', {}, soon.map((g) => el('li', {}, el('b', {}, g.name), el('span', {}, g.kind)))));
}

// ---------- cage ----------
const GAME_NAMES = Object.fromEntries(GAMES.map((g) => [g.id, g.name]));
GAME_NAMES.cage = 'Cage';
function renderCage() {
  const s = wallet.state;
  tween($('hero-bal'), s.balance, 900);
  const stats = [
    ['Stack', fmt(s.balance)],
    ['Wagered', fmt(s.stats.wagered)],
    ['Paid back', fmt(s.stats.paidOut)],
    ['Biggest win', fmt(s.stats.biggestWin)],
    ['Rounds', fmt(s.stats.rounds)],
  ];
  $('cage-stats').replaceChildren(el('dl', {}, stats.map(([k, v], i) => el('div', { class: i === 0 ? 'lead' : '' }, el('dt', {}, k), el('dd', {}, v)))));
  const low = wallet.canRefill();
  $('refill').disabled = !low;
  $('cage-note').textContent = low
    ? `You're under ${fmt(REFILL_BELOW)}. The cage will bring you back up to ${fmt(REFILL_TO)}, on the house.`
    : `Drop under ${fmt(REFILL_BELOW)} chips and the cage tops you back up to ${fmt(REFILL_TO)}, free.${s.refills ? ` Collected ${s.refills} time${s.refills > 1 ? 's' : ''}.` : ''}`;
  const ledger = $('ledger'); ledger.replaceChildren();
  if (!s.ledger.length) ledger.append(el('li', { class: 'empty' }, 'Nothing yet. Pick a table above and place your first bet.'));
  s.ledger.slice(0, 12).forEach((e) => {
    const sign = e.kind === 'wager' ? '−' : '+';
    const amt = Math.abs(e.amount);
    ledger.append(el('li', { class: 'k-' + e.kind },
      el('span', { class: 'lg-game' }, GAME_NAMES[e.game] || e.game),
      el('span', { class: 'lg-note' }, e.note || e.kind),
      el('span', { class: 'lg-amt' }, amt ? sign + fmt(amt) : '0'),
      el('time', { datetime: new Date(e.t).toISOString() }, ago(e.t))));
  });
}
function ago(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' hr ago';
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
$('refill').addEventListener('click', () => { if (wallet.refill()) toast(`The cage slides ${fmt(REFILL_TO)} chips across the counter.`); });
$('reset').addEventListener('click', () => {
  if (confirm(`Start over with ${fmt(START_BALANCE)} chips? Your stats and history will be cleared.`)) { wallet.reset(); toast('Fresh stack. Good luck.'); }
});
wallet.onChange(renderCage);
renderCage();
