// All-time Top 10 leaderboard, shared by every player (stored in Supabase).
const API = 'https://yrkwfjhmlueelbqxveqo.supabase.co/rest/v1/rpc/';
const API_KEY = 'sb_publishable_Jx1K4mdzIDw4Wn8odLGXLw_caAsZb3f'; // public key; the database decides what it can do

async function rpc(fn, args = {}) {
  const r = await fetch(API + fn, {
    method: 'POST',
    headers: { apikey: API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const txt = await r.text();
  const body = txt ? JSON.parse(txt) : null;
  if (!r.ok) throw new Error((body && body.message) || 'The leaderboard is out of reach right now.');
  if (body && body.error) throw new Error(body.error);
  return body;
}

export const topScores = () => rpc('elf_top_scores');
export const submitScore = (name, score, round, map) =>
  rpc('elf_submit_score', { p_name: name, p_score: Math.round(score), p_round: round, p_map: map });

// Score: every snowball broken is 1 point, every round cleared is 100.
export const scoreFor = (game, roundReached) => Math.max(0, (roundReached - 1) * 100 + (game.stats.pops || 0));

export function cleanName(s) {
  return String(s || '').replace(/[^A-Za-z0-9 .'_!-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}
