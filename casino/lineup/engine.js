// Lineup: a five-in-a-row card and board game, played against the House.
// Pure game rules, no DOM. Players are 'P' (you) and 'H' (the House).
import { randomInt, shuffle, seeded } from '../js/rng.js';

export const SIZE = 10;
export const HAND = 7;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['S', 'H', 'D', 'C'];
export const SUIT_GLYPH = { S: '\u2660\uFE0E', H: '\u2665\uFE0E', D: '\u2666\uFE0E', C: '\u2663\uFE0E' };
export const SUIT_NAME = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
export const CORNERS = [0, 9, 90, 99];
export const WILD = new Set(['JD', 'JC']);     // place a chip on any open square
export const REMOVE = new Set(['JH', 'JS']);   // take an opponent's chip off the board
export const other = (p) => (p === 'P' ? 'H' : 'P');
export const rankOf = (c) => c.slice(0, -1);
export const suitOf = (c) => c.slice(-1);
export const isCorner = (i) => CORNERS.includes(i);

// ---------- the board ----------
// Every card except jacks appears twice. The layout is fixed (same board every game):
// a seeded shuffle, re-drawn until the two copies of each card sit well apart.
function makeBoard() {
  const cards = [];
  for (const s of SUITS) for (const r of RANKS) if (r !== 'J') cards.push(r + s, r + s);
  const rand = seeded(1216);
  const order = shuffle(cards, rand);
  const board = [];
  let k = 0;
  for (let i = 0; i < 100; i++) board.push(isCorner(i) ? 'FREE' : order[k++]);
  const dist = (a, b) => Math.max(Math.abs((a % 10) - (b % 10)), Math.abs(((a / 10) | 0) - ((b / 10) | 0)));
  const open = board.map((c, i) => i).filter((i) => !isCorner(i));
  // swap squares until no card's two copies are within 3 squares of each other
  for (let guard = 0; guard < 20000; guard++) {
    const where = {};
    board.forEach((c, i) => (where[c] ||= []).push(i));
    const close = Object.entries(where).find(([c, [a, b]]) => c !== 'FREE' && dist(a, b) < 4);
    if (!close) break;
    const a = close[1][1], b = open[rand(open.length)];
    [board[a], board[b]] = [board[b], board[a]];
  }
  return board;
}
export const BOARD = makeBoard();
export const SPOTS = {};
BOARD.forEach((c, i) => { if (c !== 'FREE') (SPOTS[c] ||= []).push(i); });

// All windows of five squares in a row, column or diagonal.
export const WINDOWS = [];
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) for (const [dr, dc] of DIRS) {
  const w = [];
  for (let k = 0; k < 5; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= SIZE || cc < 0 || cc >= SIZE) break; w.push(rr * SIZE + cc); }
  if (w.length === 5) WINDOWS.push(w);
}
export const WINDOWS_AT = Array.from({ length: 100 }, () => []);
WINDOWS.forEach((w, wi) => w.forEach((i) => WINDOWS_AT[i].push(wi)));

// ---------- game state ----------
export function newDeck(rand = randomInt) {
  const d = [];
  for (let k = 0; k < 2; k++) for (const s of SUITS) for (const r of RANKS) d.push(r + s);
  return shuffle(d, rand);
}

export function newGame({ linesToWin = 2, first = 'P', rand = randomInt } = {}) {
  const deck = newDeck(rand);
  const s = {
    chips: Array(100).fill(null), lines: { P: [], H: [] }, locked: [], // locked: squares in a finished line
    deck, discard: [], hands: { P: [], H: [] }, turn: first, linesToWin,
    winner: null, deadUsed: false, moves: 0, last: null,
  };
  for (let k = 0; k < HAND; k++) for (const p of ['P', 'H']) s.hands[p].push(s.deck.pop());
  return s;
}

const owns = (s, i, p) => isCorner(i) || s.chips[i] === p;

export function targets(s, p, card) {
  if (WILD.has(card)) return s.chips.map((c, i) => (c === null && !isCorner(i) ? i : -1)).filter((i) => i >= 0);
  if (REMOVE.has(card)) return s.chips.map((c, i) => (c === other(p) && !s.locked.includes(i) ? i : -1)).filter((i) => i >= 0);
  return (SPOTS[card] || []).filter((i) => s.chips[i] === null);
}
// A dead card is a regular card whose two squares are both taken.
export const isDead = (s, p, card) => !WILD.has(card) && !REMOVE.has(card) && targets(s, p, card).length === 0;

export function legalMoves(s, p = s.turn) {
  const out = [];
  if (s.winner) return out;
  s.hands[p].forEach((card, h) => {
    if (isDead(s, p, card)) { if (!s.deadUsed) out.push({ type: 'dead', h, card }); return; }
    for (const i of targets(s, p, card)) out.push({ type: REMOVE.has(card) ? 'remove' : 'place', h, card, i });
  });
  return out;
}

function draw(s) {
  if (!s.deck.length) { s.deck = shuffle(s.discard); s.discard = []; }
  return s.deck.pop() || null;
}

// New lines through square i for player p. A new line may share at most one
// square with each line the player already has.
export function findNewLines(s, p, i) {
  const found = [];
  for (const [dr, dc] of DIRS) {
    // the full run of owned squares through i in this direction
    const run = [i];
    const r0 = (i / SIZE) | 0, c0 = i % SIZE;
    for (const sg of [-1, 1]) {
      let r = r0 + dr * sg, c = c0 + dc * sg;
      while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && owns(s, r * SIZE + c, p)) {
        sg < 0 ? run.unshift(r * SIZE + c) : run.push(r * SIZE + c);
        r += dr * sg; c += dc * sg;
      }
    }
    if (run.length < 5) continue;
    // slide a window of five along the run; take as many legal lines as fit
    const taken = [...s.lines[p], ...found];
    for (let k = 0; k + 5 <= run.length; k++) {
      const w = run.slice(k, k + 5);
      if (!w.includes(i)) continue; // only lines through the new chip are new
      const ok = taken.every((line) => line.filter((x) => w.includes(x)).length <= 1);
      if (ok) { found.push(w); taken.push(w); k += 3; }
    }
  }
  return found;
}

// Apply a move to a copy of the state. Throws on an illegal move.
export function play(s0, move, rand) {
  const s = structuredClone(s0);
  const p = s.turn;
  if (s.winner) throw new Error('game over');
  const card = s.hands[p][move.h];
  if (card !== move.card) throw new Error('card not in hand');
  if (move.type === 'dead') {
    if (s.deadUsed || !isDead(s, p, card)) throw new Error('not a dead card');
    s.hands[p].splice(move.h, 1); s.discard.push(card);
    const c = draw(s); if (c) s.hands[p].push(c);
    s.deadUsed = true; s.last = { p, type: 'dead', card };
    if (!legalMoves(s).length) passTurn(s, p); // nothing left to play after the swap
    return s; // otherwise the same player keeps the turn
  }
  if (!targets(s, p, card).includes(move.i)) throw new Error('illegal square');
  s.hands[p].splice(move.h, 1); s.discard.push(card);
  let newLines = [];
  if (move.type === 'remove') s.chips[move.i] = null;
  else {
    s.chips[move.i] = p;
    newLines = findNewLines(s, p, move.i);
    for (const w of newLines) { s.lines[p].push(w); for (const x of w) if (!s.locked.includes(x)) s.locked.push(x); }
    if (s.lines[p].length >= s.linesToWin) s.winner = p;
  }
  const c = draw(s); if (c) s.hands[p].push(c);
  s.last = { p, type: move.type, card, i: move.i, lines: newLines };
  s.moves++;
  if (!s.winner) passTurn(s, p);
  return s;
}

// Hand the turn over. A player with nothing at all to play passes; if neither can play, it's a draw.
function passTurn(s, p) {
  s.deadUsed = false;
  s.turn = other(p);
  if (legalMoves(s).length) return;
  s.turn = p;
  if (!legalMoves(s).length) s.winner = 'draw';
}

// ---------- the House ----------
// Scores each square for player p: how much it builds toward p's lines and how
// much it blocks the opponent's.
const BUILD = [0, 2, 9, 40, 220, 5000];
const BLOCK = [0, 1, 6, 30, 900, 0];
export function squareValue(s, p, i) {
  const o = other(p);
  let v = 0;
  for (const wi of WINDOWS_AT[i]) {
    const w = WINDOWS[wi];
    let mine = 0, theirs = 0, lockedMine = 0;
    for (const x of w) {
      if (x === i) continue;
      if (isCorner(x)) { mine++; theirs++; continue; }
      if (s.chips[x] === p) { mine++; if (s.locked.includes(x)) lockedMine++; }
      else if (s.chips[x] === o) theirs++;
    }
    const cornerCount = w.filter(isCorner).length;
    const realTheirs = theirs - cornerCount, realMine = mine - cornerCount;
    if (realTheirs === 0 && lockedMine <= 1) v += BUILD[Math.min(5, mine + 1)];
    if (realMine === 0 && realTheirs > 0) v += BLOCK[Math.min(5, theirs)];
  }
  // a touch of preference for the middle of the board
  const r = (i / SIZE) | 0, c = i % SIZE;
  return v + (9 - Math.abs(4.5 - r) - Math.abs(4.5 - c)) * 0.3;
}

// How much the opponent's chip on square i is worth to them.
function threatValue(s, p, i) {
  const o = other(p);
  let v = 0;
  for (const wi of WINDOWS_AT[i]) {
    const w = WINDOWS[wi];
    if (w.some((x) => s.chips[x] === p)) continue;
    const n = w.filter((x) => s.chips[x] === o || isCorner(x)).length;
    v += [0, 1, 4, 20, 140, 0][Math.min(5, n)];
  }
  return v;
}

export const LEVELS = {
  // sloppy: random play part of the time, half-blind to your threats
  easy: { name: 'Rookie', pays: 1.5, noise: 0.6, jackThrift: 0.2, blockSight: 0.35, random: 0.35 },
  normal: { name: 'Regular', pays: 2, noise: 0.45, jackThrift: 0.7, blockSight: 0.6, random: 0.2 },
  hard: { name: 'High Roller', pays: 2.5, noise: 0, jackThrift: 1.4, blockSight: 1, random: 0 },
};

function valueOf(s, p, m, L) {
  if (m.type === 'remove') return threatValue(s, p, m.i) * L.blockSight - 60 * L.jackThrift;
  const t = structuredClone(s); t.chips[m.i] = p;
  if (findNewLines(t, p, m.i).length) return 20000;          // finishing a line beats everything
  const o = other(p);
  let build = 0, block = 0;
  for (const wi of WINDOWS_AT[m.i]) {
    const w = WINDOWS[wi];
    let mine = 0, theirs = 0, lockedMine = 0;
    for (const x of w) {
      if (x === m.i) continue;
      if (isCorner(x)) { mine++; theirs++; continue; }
      if (s.chips[x] === p) { mine++; if (s.locked.includes(x)) lockedMine++; } else if (s.chips[x] === o) theirs++;
    }
    const corners = w.filter(isCorner).length;
    if (theirs - corners === 0 && lockedMine <= 1) build += BUILD[Math.min(5, mine + 1)];
    if (mine - corners === 0 && theirs - corners > 0) block += BLOCK[Math.min(5, theirs)];
  }
  const r = (m.i / SIZE) | 0, c = m.i % SIZE;
  let v = build + block * L.blockSight + (9 - Math.abs(4.5 - r) - Math.abs(4.5 - c)) * 0.3;
  if (WILD.has(m.card)) v -= 45 * L.jackThrift;
  // a careful player uses the copy of a card whose twin square is already gone
  if (L.jackThrift > 1 && !WILD.has(m.card)) v += (SPOTS[m.card] || []).some((x) => x !== m.i && s.chips[x] !== null) ? 3 : 0;
  return v;
}

export function houseMove(s, level = 'normal', rand = Math.random) {
  const L = LEVELS[level] || LEVELS.normal;
  const p = s.turn;
  const moves = legalMoves(s, p);
  if (!moves.length) return null;
  const dead = moves.find((m) => m.type === 'dead');
  if (dead) return dead;
  const plain = moves.filter((m) => m.type === 'place' && !WILD.has(m.card));
  if (L.random && plain.length && rand() < L.random) return plain[Math.floor(rand() * plain.length)];
  let best = null, bestV = -Infinity;
  for (const m of moves) {
    const v = valueOf(s, p, m, L) * (1 + (rand() - 0.5) * L.noise);
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}

export const cardName = (c) => {
  const r = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' }[rankOf(c)] || rankOf(c);
  return `${r} of ${SUIT_NAME[suitOf(c)]}`;
};
