// Replays one round of a leaderboard run from the recorded moves. The leaderboard
// server runs this same file, so a score only counts if the moves really earn it.
import { Game, STEP, ENGINE_VERSION } from './engine.js';

export { ENGINE_VERSION };
export const MAX_ACTIONS = 3000;

function apply(g, m) {
  if (!m || typeof m !== 'object') return;
  const t = Number.isInteger(m.i) ? g.towers[m.i] : null;
  if (m.a === 'p' && typeof m.t === 'string' && Number.isFinite(m.x) && Number.isFinite(m.y)) g.place(m.t, m.x, m.y);
  else if (m.a === 'u' && t && (m.p === 0 || m.p === 1 || m.p === 2)) g.upgrade(t, m.p);
  else if (m.a === 's' && t) g.sell(t);
  else if (m.a === 't' && t && typeof m.m === 'string' && ['first', 'last', 'strong', 'close'].includes(m.m)) g.setTargeting(t, m.m);
}

// state: the board at the end of the previous round (Game.toSave()).
// Returns the board after this round, or throws if the moves don't fit.
export function replayRound(state, seed, round, actions, maxSteps = 60 * 60 * 25) {
  if (!Array.isArray(actions) || actions.length > MAX_ACTIONS) throw new Error('bad moves');
  const g = new Game({ mode: 'campaign', fx: false, seed: 1, map: state.map });
  g.load(state);
  if (g.round !== round - 1) throw new Error('wrong round');
  g.verified = { seed };
  let i = 0;
  while (i < actions.length && actions[i].n < 0) apply(g, actions[i++]);
  g.vlog = [];
  if (!g.startRound()) throw new Error('could not start');
  let steps = 0;
  while (g.phase === 'wave') {
    while (i < actions.length && actions[i].n <= g.ticks) apply(g, actions[i++]);
    g.step(STEP);
    if (++steps > maxSteps) throw new Error('round too long');
  }
  const over = g.phase === 'over';
  const cleared = over ? g.round - 1 : g.round;
  return {
    state: g.toSave(), over, round: g.round, lives: g.lives, money: g.money,
    pops: g.stats.pops, score: Math.max(0, Math.round(cleared * 100 + g.stats.pops)),
  };
}
