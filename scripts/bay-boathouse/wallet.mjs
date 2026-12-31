// The casino bankroll: one balance of virtual chips shared by every game.
// Saved in this browser only. Chips have no cash value and can't be bought.
export const START_BALANCE = 10000;
export const REFILL_BELOW = 500;   // the cage tops you up once you drop under this
export const REFILL_TO = 5000;
const KEY = 'mitzel-casino:wallet:v1';
const LEDGER_MAX = 60;

export class MemoryBackend {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

function fresh() {
  return {
    balance: START_BALANCE,
    created: Date.now(),
    refills: 0,
    stats: { wagered: 0, paidOut: 0, biggestWin: 0, rounds: 0 },
    games: {},       // per game: { wagered, paidOut, rounds }
    ledger: [],      // newest first
  };
}

const isWhole = (n) => Number.isSafeInteger(n) && n > 0;

export class Wallet {
  constructor(storage = globalThis.localStorage || new MemoryBackend()) {
    this.storage = storage;
    this.listeners = new Set();
    this.state = this.read();
  }
  read() {
    try {
      const raw = this.storage.getItem(KEY);
      if (!raw) return fresh();
      const s = JSON.parse(raw);
      if (!s || !Number.isSafeInteger(s.balance) || s.balance < 0) return fresh();
      return { ...fresh(), ...s, stats: { ...fresh().stats, ...s.stats } };
    } catch { return fresh(); }
  }
  save() {
    try { this.storage.setItem(KEY, JSON.stringify(this.state)); } catch { /* private mode: keep in memory */ }
    for (const fn of this.listeners) fn(this.state);
  }
  // Pick up changes made in another tab.
  reload() { this.state = this.read(); for (const fn of this.listeners) fn(this.state); }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  get balance() { return this.state.balance; }
  canAfford(n) { return isWhole(n) && n <= this.state.balance; }

  log(game, kind, amount, note) {
    this.state.ledger.unshift({ t: Date.now(), game, kind, amount, balance: this.state.balance, note: note || '' });
    this.state.ledger.length = Math.min(this.state.ledger.length, LEDGER_MAX);
  }
  gameStats(game) {
    return (this.state.games[game] ||= { wagered: 0, paidOut: 0, rounds: 0 });
  }

  // Take a stake. Returns false (and changes nothing) if it can't be covered.
  wager(game, amount, note) {
    if (!this.canAfford(amount)) return false;
    this.state.balance -= amount;
    this.state.stats.wagered += amount;
    this.gameStats(game).wagered += amount;
    this.log(game, 'wager', -amount, note);
    this.save();
    return true;
  }
  // Pay back stake plus winnings (the total returned to the player), and close the round.
  settle(game, returned, staked, note) {
    if (!Number.isSafeInteger(returned) || returned < 0) throw new Error('bad payout');
    this.state.balance += returned;
    this.state.stats.paidOut += returned;
    this.state.stats.rounds += 1;
    const g = this.gameStats(game);
    g.paidOut += returned; g.rounds += 1;
    const net = returned - (staked || 0);
    if (net > this.state.stats.biggestWin) this.state.stats.biggestWin = net;
    this.log(game, net >= 0 ? (net > 0 ? 'win' : 'push') : 'loss', returned, note);
    this.save();
    return net;
  }
  canRefill() { return this.state.balance < REFILL_BELOW; }
  refill() {
    if (!this.canRefill()) return false;
    const add = REFILL_TO - this.state.balance;
    this.state.balance = REFILL_TO;
    this.state.refills += 1;
    this.log('cage', 'refill', add, 'Complimentary chips from the cage');
    this.save();
    return true;
  }
  reset() { this.state = fresh(); this.save(); }
}

export const fmt = (n) => Math.round(n).toLocaleString('en-US');
