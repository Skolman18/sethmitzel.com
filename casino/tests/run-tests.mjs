// Mitzel Casino rule tests. Run: node casino/tests/run-tests.mjs (plain Node, no installs).
import { Wallet, MemoryBackend, START_BALANCE, REFILL_TO } from '../js/wallet.js';
import { randomInt, seeded } from '../js/rng.js';
import * as R from '../roulette/engine.js';
import * as L from '../lineup/engine.js';

let pass = 0, fail = 0;
const out = [];
function test(name, fn) { try { fn(); pass++; out.push('  ok   ' + name); } catch (e) { fail++; out.push('  FAIL ' + name + '\n       ' + e.message); } }
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m || ''} expected ${b}, got ${a}`); };

// ---------- wallet ----------
test('wallet starts with the opening bankroll', () => eq(new Wallet(new MemoryBackend()).balance, START_BALANCE));
test('wager and settle move chips and keep stats', () => {
  const w = new Wallet(new MemoryBackend());
  assert(w.wager('roulette', 100));
  eq(w.balance, START_BALANCE - 100);
  eq(w.settle('roulette', 3600, 100), 3500);
  eq(w.balance, START_BALANCE + 3500);
  eq(w.state.stats.biggestWin, 3500);
  eq(w.state.games.roulette.rounds, 1);
});
test('wallet refuses bets it cannot cover, fractions and negatives', () => {
  const w = new Wallet(new MemoryBackend());
  assert(!w.wager('x', START_BALANCE + 1)); assert(!w.wager('x', 1.5)); assert(!w.wager('x', -5)); assert(!w.wager('x', 0));
  eq(w.balance, START_BALANCE);
});
test('wallet persists across instances and survives junk', () => {
  const m = new MemoryBackend();
  new Wallet(m).wager('x', 250);
  eq(new Wallet(m).balance, START_BALANCE - 250);
  m.setItem('mitzel-casino:wallet:v1', '{not json');
  eq(new Wallet(m).balance, START_BALANCE);
  m.setItem('mitzel-casino:wallet:v1', JSON.stringify({ balance: -40 }));
  eq(new Wallet(m).balance, START_BALANCE);
});
test('refill only when low', () => {
  const w = new Wallet(new MemoryBackend());
  assert(!w.refill());
  w.wager('x', START_BALANCE - 10);
  assert(w.refill()); eq(w.balance, REFILL_TO); eq(w.state.refills, 1);
});

// ---------- rng ----------
test('randomInt is uniform enough over 38 pockets', () => {
  const c = Array(38).fill(0), N = 76000;
  for (let k = 0; k < N; k++) c[randomInt(38)]++;
  const exp = N / 38, chi = c.reduce((a, x) => a + (x - exp) ** 2 / exp, 0);
  assert(chi < 82, 'chi-square too high: ' + chi.toFixed(1)); // 37 dof, p≈1e-5 cutoff
});

// ---------- roulette (American, double zero) ----------
test('wheel has 38 distinct pockets incl. 00, 18 red', () => {
  eq(R.WHEEL.length, 38); eq(new Set(R.WHEEL).size, 38); assert(R.WHEEL.includes(R.DZ));
  eq(R.WHEEL.filter((n) => R.color(n) === 'red').length, 18);
  eq(R.color(R.DZ), 'green'); eq(R.name(R.DZ), '00');
  // 0 and 00 sit opposite each other
  eq(Math.abs(R.WHEEL.indexOf(0) - R.WHEEL.indexOf(R.DZ)), 19);
});
test('payout odds by bet size', () => {
  eq(R.oddsFor('n:17'), 35); eq(R.oddsFor('n:00'), 35); eq(R.oddsFor('s:17-20'), 17); eq(R.oddsFor('s:0-00'), 17);
  eq(R.oddsFor('s:00-3'), 17); eq(R.oddsFor('st:1'), 11); eq(R.oddsFor('tr:0-00-2'), 11); eq(R.oddsFor('c:1'), 8);
  eq(R.oddsFor('f:0-00-1-2-3'), 6); eq(R.oddsFor('l:31'), 5); eq(R.oddsFor('d:2'), 2);
  eq(R.oddsFor('col:3'), 2); eq(R.oddsFor('red'), 1); eq(R.oddsFor('high'), 1);
});
test('covers is right for edge bets', () => {
  eq(R.covers('c:32').join(), '32,33,35,36'); eq(R.covers('l:31').join(), '31,32,33,34,35,36');
  eq(R.covers('col:1').length, 12); assert(R.covers('col:1').includes(34));
  eq(R.covers('d:3')[0], 25); eq(R.covers('n:00').join(), '37'); eq(R.covers('tr:00-2-3').join(), '37,2,3');
});
test('fake bets are rejected', () => {
  for (const k of ['s:3-4', 's:1-3', 's:0-4', 's:0-3', 's:00-1', 's:0-37', 'c:3', 'c:33', 'st:2', 'l:34', 'n:37', 'n:38', 'n:-1', 'n:01', 'n:000',
    'tr:0-1-3', 'tr:0-2-3', 'f:0-1-2-3', 'd:4', 'zzz', 's:5-2', 's:0-0'])
    assert(R.covers(k) === null, k + ' should be invalid');
});
test('every inside split between numbers is valid', () => {
  const all = [];
  for (let n = 1; n <= 33; n++) all.push('s:' + n + '-' + (n + 3));
  for (let n = 1; n <= 35; n++) if (n % 3) all.push('s:' + n + '-' + (n + 1));
  all.forEach((k) => assert(R.covers(k), k));
  eq(all.length, 57);
});
test('settle pays stake plus winnings; zeros beat outside bets', () => {
  const b = { 'n:0': 10, 'n:00': 5, red: 100, 'd:1': 50, 'f:0-00-1-2-3': 20 };
  const r0 = R.settle(b, 0); eq(r0.returned, 10 * 36 + 20 * 7); eq(r0.staked, 185);
  const rz = R.settle(b, R.DZ); eq(rz.returned, 5 * 36 + 20 * 7);
  const r1 = R.settle(b, 1); eq(r1.returned, 200 + 150 + 140);
  const r2 = R.settle(b, 2); eq(r2.returned, 150 + 140); // 2 is black
});
test('every bet has the 5.26% house edge (five-number: 7.89%)', () => {
  for (const k of ['n:5', 'n:00', 's:1-4', 's:0-00', 'st:4', 'tr:0-00-2', 'c:5', 'l:7', 'd:1', 'col:2', 'red', 'odd', 'low']) {
    let ret = 0; for (const n of R.WHEEL) ret += R.settle({ [k]: 38 }, n).returned;
    eq(ret, 36 * 38, k);
  }
  let ret = 0; for (const n of R.WHEEL) ret += R.settle({ 'f:0-00-1-2-3': 38 }, n).returned;
  eq(ret, 35 * 38, 'five number');
});
test('labels show 00', () => { eq(R.label('s:0-00'), 'Split 0-00'); eq(R.label('n:00'), 'Straight 00'); });
const boostOf = (...tiers) => R.asBoost({ tiers: tiers.map(([odds, numbers]) => ({ odds, numbers })) });
test('lucky numbers pay their odds straight up only', () => {
  const b = { 'n:17': 10, 's:17-20': 10, red: 10, 'n:5': 10 };
  eq(R.settle(b, 17, boostOf([90, [17]])).returned, 10 * 91 + 10 * 18);   // split and red don't get the boost
  eq(R.settle(b, 17, boostOf([120, [17]])).returned, 10 * 121 + 10 * 18);
  eq(R.settle(b, 17).returned, 10 * 36 + 10 * 18);
  eq(R.settle({ 'n:00': 1 }, R.DZ, boostOf([120, [R.DZ, 4]])).returned, 121);
  eq(R.settle({ 'n:5': 1 }, 17, boostOf([90, [5]])).returned, 0);
});
test('a spin with both tiers pays each number its own odds', () => {
  const both = boostOf([90, [5]], [120, [17, 32]]);
  eq(R.settle({ 'n:5': 1 }, 5, both).returned, 91);
  eq(R.settle({ 'n:32': 1 }, 32, both).returned, 121);
  eq(R.settle({ 'n:5': 1, 'n:32': 1, 'n:17': 1 }, 17, both).returned, 121);
});
test('older saved spins still settle', () => {
  eq(R.settle({ 'n:5': 1 }, 5, R.asBoost([5])).returned, 91);
  eq(R.settle({ 'n:5': 1 }, 5, R.asBoost({ odds: 120, numbers: [5] })).returned, 121);
  eq(R.settle({ 'n:5': 1 }, 5, R.asBoost(undefined)).returned, 36);
});
test('lucky tiers: 90x about 1 in 2, 120x about 1 in 5, both about 1 in 10', () => {
  const N = 20000; let t90 = 0, t120 = 0, both = 0;
  for (let k = 0; k < N; k++) {
    const b = R.drawBoost();
    eq(new Set(b.numbers).size, b.numbers.length, 'tiers never share a pocket');
    for (const t of b.tiers) assert(t.numbers.length >= 1 && t.numbers.length <= 2 && t.numbers.every((n) => R.WHEEL.includes(n)));
    const odds = b.tiers.map((t) => t.odds);
    if (odds.includes(90)) t90++;
    if (odds.includes(120)) t120++;
    if (odds.length === 2) both++;
  }
  assert(Math.abs(t90 / N - 0.5) < 0.015, '90x rate ' + t90 / N);
  assert(Math.abs(t120 / N - 0.2) < 0.015, '120x rate ' + t120 / N);
  assert(Math.abs(both / N - 0.1) < 0.012, 'both rate ' + both / N);
});
test('limits', () => {
  assert(R.validate({ 'n:1': R.SPOT_MAX + 1 })); assert(!R.validate({ 'n:1': R.SPOT_MAX }));
  const big = {}; for (let n = 1; n <= 11; n++) big['n:' + n] = 5000; assert(R.validate(big));
  assert(R.validate({ 'n:1': 2.5 }));
});
test('spin lands on every pocket, 00 included', () => {
  const seen = new Set(); for (let k = 0; k < 4000; k++) seen.add(R.spin()); eq(seen.size, 38);
});

// ---------- lineup ----------
test('board: 4 free corners, 48 cards twice, no jacks', () => {
  eq(L.BOARD.filter((c) => c === 'FREE').length, 4);
  eq(Object.keys(L.SPOTS).length, 48);
  assert(Object.values(L.SPOTS).every((v) => v.length === 2));
  assert(!L.BOARD.some((c) => c.startsWith('J')));
});
test('the board is the same every time it loads', async () => {
  const again = await import('../lineup/engine.js?again');
  eq(again.BOARD.join(), L.BOARD.join());
});
test('192 windows of five on a 10x10 board', () => eq(L.WINDOWS.length, 192));
test('new game deals 7 each from 104 cards', () => {
  const s = L.newGame({ rand: seeded(3) });
  eq(s.hands.P.length, 7); eq(s.hands.H.length, 7); eq(s.deck.length, 90);
});
const blank = (o = {}) => ({ ...L.newGame({ rand: seeded(9) }), ...o });
test('five in a row makes a line; corners count for both', () => {
  const s = blank();
  [1, 2, 3, 4].forEach((i) => (s.chips[i] = 'P'));            // with corner 0 -> 0..4
  s.chips[5] = 'P';
  const lines = L.findNewLines(s, 'P', 4);
  eq(lines.length, 1);
  eq(lines[0].join(), '0,1,2,3,4');
});
test('a second line may share only one square', () => {
  const s = blank();
  for (let i = 11; i <= 15; i++) s.chips[i] = 'P';
  s.lines.P.push([11, 12, 13, 14, 15]); s.locked.push(11, 12, 13, 14, 15);
  for (let i = 16; i <= 18; i++) s.chips[i] = 'P';
  s.chips[19] = 'P';
  // 15..19 shares one square (15): legal
  eq(L.findNewLines(s, 'P', 19).length, 1);
  const t = blank();
  for (let i = 11; i <= 16; i++) t.chips[i] = 'P';
  t.lines.P.push([11, 12, 13, 14, 15]);
  // 12..16 would share four squares: not a new line
  eq(L.findNewLines(t, 'P', 16).length, 0);
});
test('nine in a row through the middle makes two lines at once', () => {
  const s = blank();
  for (let i = 21; i <= 29; i++) if (i !== 25) s.chips[i] = 'P';
  s.chips[25] = 'P';
  eq(L.findNewLines(s, 'P', 25).length, 2);
});
test('jacks: two-eyed wild, one-eyed removes unlocked enemy chips', () => {
  const s = blank();
  s.chips[44] = 'H'; s.chips[45] = 'H'; s.locked.push(45);
  eq(L.targets(s, 'P', 'JD').length, 100 - 4 - 2);
  eq(L.targets(s, 'P', 'JH').join(), '44');
});
test('dead card can be swapped once per turn and keeps the turn', () => {
  let s = blank();
  const card = s.hands.P[0].startsWith('J') ? 'AS' : s.hands.P[0];
  s.hands.P[0] = card;
  for (const i of L.SPOTS[card]) s.chips[i] = 'H';
  assert(L.isDead(s, 'P', card));
  const m = L.legalMoves(s).find((x) => x.type === 'dead');
  assert(m, 'dead move offered');
  s = L.play(s, m);
  eq(s.turn, 'P'); eq(s.hands.P.length, 7); assert(s.deadUsed);
  assert(!L.legalMoves(s).some((x) => x.type === 'dead'));
});
test('illegal moves throw', () => {
  const s = blank();
  let threw = false; try { L.play(s, { type: 'place', h: 0, card: 'XX', i: 5 }); } catch { threw = true; }
  assert(threw);
});
test('full games against itself always finish with a winner', () => {
  const rand = seeded(42);
  const rf = () => rand(1e9) / 1e9;
  let wins = { P: 0, H: 0, draw: 0 };
  for (let g = 0; g < 30; g++) {
    let s = L.newGame({ rand, first: g % 2 ? 'P' : 'H' });
    let guard = 0;
    while (!s.winner && guard++ < 600) {
      const lvl = s.turn === 'P' ? 'hard' : 'easy';
      const m = L.houseMove(s, lvl, rf);
      s = L.play(s, m);
      // invariants
      eq(s.hands.P.length + s.hands.H.length + s.deck.length + s.discard.length, 104, 'card count');
    }
    assert(s.winner, 'game ' + g + ' did not finish');
    wins[s.winner]++;
  }
  assert(wins.P > wins.H, `the strong level should beat the easy one (${JSON.stringify(wins)})`);
});
test('the House finishes a line when it can and blocks four in a row', () => {
  const s = blank({ turn: 'H' });
  s.hands.H = ['JD', 'AS', 'AS', 'AS', 'AS', 'AS', 'AS'];
  [51, 52, 53, 54].forEach((i) => (s.chips[i] = 'H'));
  const m = L.houseMove(s, 'hard', () => 0.5);
  assert(m.i === 50 || m.i === 55, 'should complete its line, played ' + m.i);
  const t = blank({ turn: 'H' });
  t.hands.H = ['JC', 'AS', 'AS', 'AS', 'AS', 'AS', 'AS'];
  [61, 62, 63, 64].forEach((i) => (t.chips[i] = 'P'));
  const b = L.houseMove(t, 'hard', () => 0.5);
  assert(b.i === 60 || b.i === 65, 'should block, played ' + b.i);
});

console.log(out.join('\n'));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
