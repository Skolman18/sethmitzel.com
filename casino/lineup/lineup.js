import { mountBar, wallet, el, fmt, toast } from '../js/shell.js';
import * as L from './engine.js';

const GAME = 'lineup';
const SAVE = 'mitzel-casino:lineup:v1';
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BUYINS = [100, 250, 500, 1000, 2500, 5000, 10000];

mountBar({ root: '../', title: 'Lineup' });

let table = load();      // { state, level, stake, len, settled, log }
let selected = null;     // index into the player's hand
let houseTimer = null;
let prefs = (() => { try { return JSON.parse(localStorage.getItem(SAVE + ':prefs')) || {}; } catch { return {}; } })();
prefs = { level: 'normal', stake: 500, len: 2, ...prefs };

function load() { try { const t = JSON.parse(localStorage.getItem(SAVE)); return t && t.state ? t : null; } catch { return null; } }
function save() { try { table ? localStorage.setItem(SAVE, JSON.stringify(table)) : localStorage.removeItem(SAVE); } catch {} }
function savePrefs() { try { localStorage.setItem(SAVE + ':prefs', JSON.stringify(prefs)); } catch {} }

// ---------- cards ----------
const isRed = (c) => c[c.length - 1] === 'H' || c[c.length - 1] === 'D';
function cardFace(c, big = false) {
  const r = L.rankOf(c), s = L.suitOf(c);
  const kids = [el('span', { class: 'r' }, r), el('span', { class: 's suit' }, L.SUIT_GLYPH[s])];
  if (big && L.WILD.has(c)) kids.push(el('span', { class: 'tag' }, 'Wild'));
  if (big && L.REMOVE.has(c)) kids.push(el('span', { class: 'tag' }, 'Remove'));
  return kids;
}

// ---------- setup ----------
function showSetup() {
  $('game').hidden = true; $('setup').hidden = false;
  const lv = $('levels'); lv.replaceChildren();
  for (const [k, v] of Object.entries(L.LEVELS)) {
    const blurb = { easy: 'Plays loose and misses your threats.', normal: 'Solid, with the odd lapse.', hard: 'Blocks everything and saves its jacks.' }[k];
    lv.append(el('label', { class: 'level' }, el('input', { type: 'radio', name: 'lvl', value: k, checked: prefs.level === k }),
      el('span', {}, el('b', {}, v.name), el('em', {}, `pays ${v.pays}×`), el('small', {}, blurb))));
  }
  document.querySelector(`input[name="len"][value="${prefs.len}"]`).checked = true;
  const bi = $('buyins'); bi.replaceChildren();
  for (const b of BUYINS) {
    const ok = b <= wallet.balance;
    bi.append(el('label', { class: 'buyin' + (ok ? '' : ' off') }, el('input', { type: 'radio', name: 'stake', value: b, checked: prefs.stake === b && ok, disabled: !ok }),
      el('span', { class: 'chip', 'data-d': b >= 1000 ? 1000 : b >= 500 ? 500 : b >= 100 ? 100 : 25 }, b >= 1000 ? b / 1000 + 'K' : String(b))));
  }
  if (!document.querySelector('input[name="stake"]:checked')) { const first = [...document.querySelectorAll('input[name="stake"]:not(:disabled)')].pop(); if (first) first.checked = true; }
  updatePayline();
}
function readForm() {
  return {
    level: document.querySelector('input[name="lvl"]:checked')?.value || 'normal',
    len: Number(document.querySelector('input[name="len"]:checked')?.value || 2),
    stake: Number(document.querySelector('input[name="stake"]:checked')?.value || 0),
  };
}
function updatePayline() {
  const f = readForm();
  const can = f.stake > 0 && wallet.canAfford(f.stake);
  $('deal').disabled = !can;
  $('payline').innerHTML = '';
  if (!can) { $('payline').append(wallet.balance < 100 ? el('span', {}, 'You need at least 100 chips. ', el('a', { href: '../#cage' }, 'Visit the cage'), '.') : 'Pick a buy-in.'); return; }
  const win = Math.floor(f.stake * L.LEVELS[f.level].pays);
  $('payline').append('Win and collect ', el('b', {}, fmt(win)), ` on ${fmt(f.stake)}.`);
}
$('setup-form').addEventListener('change', updatePayline);
$('setup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = readForm();
  prefs = f; savePrefs();
  startGame(f);
});

function startGame({ level, len, stake }) {
  if (!wallet.wager(GAME, stake, `Buy-in vs ${L.LEVELS[level].name}`)) { toast('Not enough chips for that buy-in.'); return; }
  const first = Math.random() < 0.5 ? 'P' : 'H';
  table = { state: L.newGame({ linesToWin: len, first }), level, stake, len, settled: false, log: [] };
  addLog(first === 'P' ? 'Coin toss: you go first.' : `Coin toss: the House goes first.`);
  save();
  selected = null;
  showGame();
}

// ---------- game ----------
const squares = [];
function buildBoard() {
  const b = $('board'); b.replaceChildren(); squares.length = 0;
  L.BOARD.forEach((c, i) => {
    const sq = el('button', { type: 'button', class: 'sq' + (c === 'FREE' ? ' free' : isRed(c) ? ' red' : ''), 'data-i': i, role: 'gridcell' });
    if (c === 'FREE') sq.append(el('span', { class: 'star', 'aria-hidden': 'true' }), el('span', { class: 'sr' }, 'Free corner'));
    else sq.append(...cardFace(c));
    sq.append(el('span', { class: 'mark', 'aria-hidden': 'true' }));
    squares.push(sq); b.append(sq);
  });
}
buildBoard();

function showGame() {
  $('setup').hidden = true; $('game').hidden = false;
  $('house-name').textContent = L.LEVELS[table.level].name;
  $('target').textContent = table.len === 1 ? 'first line wins' : 'first to 2 lines';
  render();
  maybeHouse();
}

function addLog(text, who = '') {
  table.log.unshift({ text, who });
  table.log.length = Math.min(table.log.length, 8);
}

function render() {
  const s = table.state;
  const mine = s.turn === 'P' && !s.winner;
  const legal = mine && selected != null ? L.targets(s, 'P', s.hands.P[selected]) : [];
  const lockedSet = new Set(s.locked);
  squares.forEach((sq, i) => {
    const chip = s.chips[i];
    sq.dataset.chip = chip || '';
    sq.classList.toggle('locked', lockedSet.has(i) && !L.isCorner(i));
    sq.classList.toggle('target', legal.includes(i));
    sq.classList.toggle('last', !!s.last && s.last.i === i && s.last.type !== 'dead');
    sq.classList.toggle('removed', !!s.last && s.last.i === i && s.last.type === 'remove');
    const card = L.BOARD[i];
    const who = chip === 'P' ? ', your chip' : chip === 'H' ? ', House chip' : '';
    sq.setAttribute('aria-label', (card === 'FREE' ? 'Free corner' : L.cardName(card)) + who + (legal.includes(i) ? ', playable' : ''));
    sq.disabled = !mine;
  });
  // winning lines
  document.querySelectorAll('.sq.inline').forEach((n) => n.classList.remove('inline'));
  for (const p of ['P', 'H']) for (const w of s.lines[p]) w.forEach((i) => squares[i].classList.add('inline', 'in-' + p));
  $('lines-P').textContent = s.lines.P.length;
  $('lines-H').textContent = s.lines.H.length;
  $('deck').textContent = `${s.deck.length} in the shoe`;
  $('pot').textContent = `Stake ${fmt(table.stake)} · pays ${fmt(Math.floor(table.stake * L.LEVELS[table.level].pays))}`;

  // hand
  const hand = $('hand'); hand.replaceChildren();
  s.hands.P.forEach((c, h) => {
    const dead = L.isDead(s, 'P', c);
    const b = el('button', { type: 'button', class: 'card' + (isRed(c) ? ' red' : '') + (h === selected ? ' sel' : '') + (dead ? ' dead' : '') + (L.WILD.has(c) || L.REMOVE.has(c) ? ' jack' : ''),
      'aria-pressed': h === selected ? 'true' : 'false', 'aria-label': L.cardName(c) + (dead ? ', dead card' : L.WILD.has(c) ? ', wild' : L.REMOVE.has(c) ? ', removes a House chip' : ''), disabled: !mine }, ...cardFace(c, true));
    b.addEventListener('click', () => { selected = selected === h ? null : h; render(); });
    hand.append(b);
  });
  const selDead = mine && selected != null && L.isDead(s, 'P', s.hands.P[selected]);
  $('dead').hidden = !selDead;
  $('dead').disabled = s.deadUsed;
  $('forfeit').hidden = !!s.winner;

  // status
  let msg;
  if (s.winner) msg = '';
  else if (!mine) msg = `${L.LEVELS[table.level].name} is thinking…`;
  else if (selected == null) msg = 'Your turn. Pick a card from your hand.';
  else {
    const c = s.hands.P[selected];
    if (selDead) msg = s.deadUsed ? 'Dead card. You already traded one this turn.' : 'Both squares for this card are taken. Trade it for a new one.';
    else if (L.WILD.has(c)) msg = 'Wild jack: tap any open square.';
    else if (L.REMOVE.has(c)) msg = legal.length ? 'Tap a House chip to take it off.' : 'No House chips to remove yet.';
    else msg = `Tap a lit ${L.cardName(c)} square.`;
  }
  $('status').textContent = msg;
  document.body.classList.toggle('house-turn', !mine && !s.winner);

  // log
  const log = $('log'); log.replaceChildren();
  table.log.forEach((e) => log.append(el('li', { class: e.who }, e.text)));

  // end
  $('end').hidden = !s.winner;
  if (s.winner) showEnd();
}

function describe(move, who) {
  const name = who === 'P' ? 'You' : L.LEVELS[table.level].name;
  const sq = (i) => (L.BOARD[i] === 'FREE' ? 'a corner' : L.cardName(L.BOARD[i]));
  if (move.type === 'dead') return `${name} traded a dead ${L.cardName(move.card)}.`;
  if (move.type === 'remove') return `${name} played the ${L.cardName(move.card)} and removed a chip from ${sq(move.i)}.`;
  if (L.WILD.has(move.card)) return `${name} played the wild ${L.cardName(move.card)} on ${sq(move.i)}.`;
  return `${name} played ${L.cardName(move.card)}.`;
}

function doMove(move) {
  const who = table.state.turn;
  table.state = L.play(table.state, move);
  addLog(describe(move, who), who);
  const lines = table.state.last.lines || [];
  if (lines.length && !table.state.winner) addLog(who === 'P' ? 'You made a line.' : 'The House made a line.', who);
  selected = null;
  if (table.state.winner) settle();
  save();
  render();
  maybeHouse();
}

function playSquare(i) {
  const s = table.state;
  if (s.turn !== 'P' || s.winner) return;
  let h = selected;
  // tapping a square without a card picked: use the matching card (plain cards before jacks)
  if (h == null || !L.targets(s, 'P', s.hands.P[h]).includes(i)) {
    const options = s.hands.P.map((c, k) => ({ c, k })).filter(({ c }) => L.targets(s, 'P', c).includes(i));
    const pick = options.find(({ c }) => !L.WILD.has(c) && !L.REMOVE.has(c));
    if (!pick) {
      if (h != null) toast('That square isn’t open for this card.');
      else if (options.length) toast('Pick your jack first to use it here.');
      return;
    }
    h = pick.k;
  }
  const card = s.hands.P[h];
  doMove({ type: L.REMOVE.has(card) ? 'remove' : 'place', h, card, i });
}
$('board').addEventListener('click', (e) => { const sq = e.target.closest('.sq'); if (sq) playSquare(Number(sq.dataset.i)); });
$('dead').addEventListener('click', () => {
  const s = table.state;
  if (selected == null) return;
  doMove({ type: 'dead', h: selected, card: s.hands.P[selected] });
});

function maybeHouse() {
  clearTimeout(houseTimer);
  const s = table?.state;
  if (!s || s.winner || s.turn !== 'H') return;
  houseTimer = setTimeout(() => {
    const m = L.houseMove(table.state, table.level);
    if (m) doMove(m);
  }, reduced ? 250 : 650 + Math.random() * 500);
}

$('forfeit').addEventListener('click', () => {
  if (!table || table.state.winner) return;
  if (!confirm(`Fold this game? You lose your ${fmt(table.stake)} buy-in.`)) return;
  table.state.winner = 'H'; table.folded = true;
  addLog('You folded.', 'P');
  settle(); save(); render();
});

// ---------- settle ----------
function settle() {
  if (table.settled) return;
  const w = table.state.winner;
  const pays = L.LEVELS[table.level].pays;
  const returned = w === 'P' ? Math.floor(table.stake * pays) : w === 'draw' ? table.stake : 0;
  wallet.settle(GAME, returned, table.stake, w === 'P' ? `Beat the ${L.LEVELS[table.level].name}` : w === 'draw' ? 'Draw, buy-in returned' : `Lost to the ${L.LEVELS[table.level].name}`);
  table.settled = true; table.returned = returned;
}
function showEnd() {
  const w = table.state.winner;
  const k = $('end-k'), line = $('end-line');
  $('end').dataset.tone = w === 'P' ? 'win' : w === 'H' ? 'loss' : '';
  if (w === 'P') { k.textContent = `You win ${fmt(table.returned - table.stake)}`; line.textContent = `${fmt(table.returned)} back to your stack.`; }
  else if (w === 'H') { k.textContent = table.folded ? 'Folded' : 'The House wins'; line.textContent = `${fmt(table.stake)} to the house.`; }
  else { k.textContent = 'A draw'; line.textContent = 'Nobody can move. Your buy-in comes back.'; }
  $('again').disabled = !wallet.canAfford(table.stake);
}
$('again').addEventListener('click', () => { const t = table; table = null; save(); startGame({ level: t.level, len: t.len, stake: t.stake }); });
$('change').addEventListener('click', () => { table = null; save(); showSetup(); });

// keyboard: 1-7 picks a card
document.addEventListener('keydown', (e) => {
  if (!table || e.target.closest('input')) return;
  const n = Number(e.key);
  if (n >= 1 && n <= table.state.hands.P.length && table.state.turn === 'P') { selected = selected === n - 1 ? null : n - 1; render(); }
  if (e.key === 'Escape') { selected = null; render(); }
});
wallet.onChange(() => { if (!$('setup').hidden) updatePayline(); });

// ---------- start ----------
if (table) {
  if (table.state.winner && !table.settled) { settle(); save(); }
  showGame();
} else showSetup();
