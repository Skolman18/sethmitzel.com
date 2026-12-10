// All-time Top 10 leaderboard, shared by every player (stored in Supabase).
// Scores are honest: every round of a campaign is sent to the leaderboard server,
// which replays the exact same moves with the same game code and keeps its own
// score. Players can only post the score the server worked out.
import { ENGINE_VERSION } from './engine.js';

const BASE = 'https://yrkwfjhmlueelbqxveqo.supabase.co';
const API_KEY = 'sb_publishable_Jx1K4mdzIDw4Wn8odLGXLw_caAsZb3f'; // public key; the database decides what it can do

async function call(url, args) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { apikey: API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const txt = await r.text();
  let body = null; try { body = txt ? JSON.parse(txt) : null; } catch (e) { /* not json */ }
  if (!r.ok || (body && body.error)) {
    const err = new Error((body && (body.error || body.message)) || 'The leaderboard is out of reach right now.');
    err.code = body && body.code; err.status = r.status;
    throw err;
  }
  return body;
}
const run = (args) => call(`${BASE}/functions/v1/elf-run`, { ...args, engine: ENGINE_VERSION });

export const topScores = () => call(`${BASE}/rest/v1/rpc/elf_top_scores`, {});
export const startRun = (map) => run({ op: 'start', map });
export const sendRound = (id, round, actions) => run({ op: 'round', id, round, actions });
export const postRun = (id, name) => run({ op: 'post', id, name });

// Score: every snowball broken is 1 point, every round cleared is 100.
export const scoreFor = (game, roundReached) => Math.max(0, (roundReached - 1) * 100 + (game.stats.pops || 0));

export function cleanName(s) {
  return String(s || '').replace(/[^A-Za-z0-9 .'_!-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}
