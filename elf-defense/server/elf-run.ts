// Supabase Edge Function "elf-run": the honest-score referee for Elf Defense.
// It replays every round with the game's own code (pinned to one commit of the site)
// and keeps the score itself. Players can only post what this function worked out.
import { replayRound, ENGINE_VERSION } from 'https://raw.githubusercontent.com/Skolman18/sethmitzel.com/__SHA__/elf-defense/js/verify.js';
import { Game } from 'https://raw.githubusercontent.com/Skolman18/sethmitzel.com/__SHA__/elf-defense/js/engine.js';
import { MAPS } from 'https://raw.githubusercontent.com/Skolman18/sethmitzel.com/__SHA__/elf-defense/js/map.js';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const fail = (error: string, code = 'bad', status = 400) => json({ error, code }, status);

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) },
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`db ${r.status}: ${t}`);
  return t ? JSON.parse(t) : null;
}
const getRun = async (id: string) => (await db(`elf_runs?id=eq.${encodeURIComponent(id)}&select=*`))[0];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const scoreOf = (r: any) => ({ round: r.round, score: r.score, lives: Number(r.lives), over: r.status === 'over', name: r.name });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail('POST only', 'bad', 405);
  let b: any;
  try { b = await req.json(); } catch { return fail('Bad request'); }
  if (b.engine !== ENGINE_VERSION) return fail('The game was updated. Refresh the page to keep this game on the leaderboard.', 'update', 409);
  try {
    if (b.op === 'start') {
      const map = typeof b.map === 'string' && Object.hasOwn(MAPS, b.map) ? b.map : 'village';
      const g = new Game({ mode: 'campaign', fx: false, map });
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      const [row] = await db('elf_runs', { method: 'POST', body: JSON.stringify({ seed, map, engine: ENGINE_VERSION, state: g.toSave(), lives: g.lives }) });
      return json({ id: row.id, seed });
    }
    if (typeof b.id !== 'string' || !UUID.test(b.id)) return fail('Unknown game');
    const row = await getRun(b.id);
    if (!row) return fail('Unknown game');

    if (b.op === 'round') {
      const round = Number(b.round);
      if (row.engine !== ENGINE_VERSION) return fail('This game started on an older version.', 'old');
      if (round <= row.round) return json({ ok: true, ...scoreOf(row) }); // already counted
      if (row.status === 'over') return fail('This game is already over.', 'over');
      if (round !== row.round + 1) return fail('A round is missing.', 'gap');
      let res;
      try { res = replayRound(row.state, Number(row.seed), round, b.actions); }
      catch (e) { return fail(`That round could not be checked (${(e as Error).message}).`, 'replay'); }
      const [upd] = await db(`elf_runs?id=eq.${row.id}&round=eq.${row.round}`, {
        method: 'PATCH',
        body: JSON.stringify({ state: res.state, round: res.round, score: res.score, lives: res.lives, status: res.over ? 'over' : 'active', updated_at: new Date().toISOString() }),
      });
      if (!upd) return json({ ok: true, ...scoreOf(await getRun(b.id)) });
      return json({ ok: true, ...scoreOf(upd), money: res.money });
    }

    if (b.op === 'post') {
      const name = String(b.name || '').replace(/\s+/g, ' ').trim();
      if (name.length < 1 || name.length > 16) return fail('Names need 1 to 16 characters.');
      if (!/^[A-Za-z0-9 .'_!-]+$/.test(name)) return fail('Use letters, numbers and spaces only.');
      if (row.status !== 'over' && row.round < 100) return fail('Scores post when the game ends or after round 100.');
      if (row.name && row.name.toLowerCase() !== name.toLowerCase()) return fail(`This game was already posted as ${row.name}.`);
      if (!row.name) await db(`elf_runs?id=eq.${row.id}`, { method: 'PATCH', body: JSON.stringify({ name }) });
      const key = name.toLowerCase();
      const cleared = row.status === 'over' ? row.round - 1 : row.round;
      const [old] = await db(`elf_scores?name_key=eq.${encodeURIComponent(key)}&select=score`);
      if (!old) await db('elf_scores', { method: 'POST', body: JSON.stringify({ name, name_key: key, score: row.score, round: row.round, map: row.map, run_id: row.id }) });
      else if (row.score > old.score) await db(`elf_scores?name_key=eq.${encodeURIComponent(key)}`, { method: 'PATCH', body: JSON.stringify({ name, score: row.score, round: row.round, map: row.map, run_id: row.id, created_at: new Date().toISOString() }) });
      const higher = await db(`elf_scores?score=gt.${row.score}&select=id`);
      return json({ ok: true, rank: higher.length + 1, score: row.score, round: cleared, best: old && old.score >= row.score ? old.score : row.score });
    }
    return fail('Unknown request');
  } catch (e) {
    console.error(e);
    return fail('The leaderboard had a problem. Try again in a moment.', 'server', 500);
  }
});
