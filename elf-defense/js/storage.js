// Progress saving. Uses the browser's localStorage (no account needed).
// Snowbox play never changes campaign records.
import { RULES } from './config.js';

// Frozen Lake Crossing unlocks once you reach this round on any map.
import { MAPS, MAP_ORDER } from './map.js';
export const MAP_UNLOCK_ROUND = 40; // Frozen Lake (each map has its own unlockRound)
export const MAP_ACH = { lake: 'lakeMap', candy: 'candyMap', ranch: 'ranchMap' };

const KEY = 'elfDefense.v1';

export const ACHIEVEMENTS = [
  { id: 'firstPop', name: 'First Snowball Destroyed', desc: 'Break your first snowball.' },
  { id: 'round10', name: 'First 10 Rounds', desc: 'Survive 10 rounds.' },
  { id: 'firstBoss', name: 'First Boss Defeated', desc: 'Take down a Frost Giant.' },
  { id: 'round25', name: '25 Rounds Survived', desc: 'Survive 25 rounds.' },
  { id: 'snowbox', name: 'Snowbox Unlocked', desc: 'Reach round 26.' },
  { id: 'round50', name: '50 Rounds Survived', desc: 'Survive 50 rounds.' },
  { id: 'jack', name: 'Jack Frost Defeated', desc: 'Defeat Jack Frost on round 100.' },
  { id: 'round100', name: '100 Rounds Survived', desc: 'Complete the campaign.' },
  { id: 'lakeMap', name: 'New Horizons', desc: 'Reach round 40 to unlock Frozen Lake Crossing.' },
  { id: 'candyMap', name: 'Sweet Tooth', desc: 'Reach round 50 to unlock Candy Cane Lane.' },
  { id: 'ranchMap', name: 'Reindeer Wrangler', desc: 'Reach round 60 to unlock Reindeer Ranch.' },
];

export class MemoryBackend {
  constructor() { this.m = {}; }
  getItem(k) { return k in this.m ? this.m[k] : null; }
  setItem(k, v) { this.m[k] = String(v); }
  removeItem(k) { delete this.m[k]; }
}

function defaults() {
  return {
    bestRound: 0, bestEndless: 0, snowboxUnlocked: false, campaign: null, bestByMap: {},
    achievements: {}, settings: { music: 0.5, sfx: 0.7, muted: false, effects: 'high', autoStart: false },
    seenIntro: false,
  };
}

export class Store {
  constructor(backend) {
    this.backend = backend || (typeof localStorage !== 'undefined' ? localStorage : new MemoryBackend());
    this.data = defaults();
    try {
      const raw = this.backend.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        this.data = { ...defaults(), ...d, settings: { ...defaults().settings, ...(d.settings || {}) } };
      }
    } catch { /* corrupted or blocked storage: start fresh */ }
  }

  save() {
    try { this.backend.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage full or private mode */ }
  }

  unlock(id) {
    if (this.data.achievements[id]) return false;
    this.data.achievements[id] = Date.now();
    this.save();
    return true;
  }

  // Called when a round is completed. Returns what newly unlocked.
  recordRound(r, mode, map = 'village') {
    const out = { snowbox: false, newMap: null, achievements: [] };
    if (mode !== 'campaign') return out;
    const d = this.data;
    d.bestByMap = d.bestByMap || {};
    if (r > (d.bestByMap[map] || 0)) d.bestByMap[map] = r;
    for (const id of MAP_ORDER) { const u = MAPS[id].unlockRound; if (u && r >= u && d.bestRound < u) out.newMap = id; }
    if (r > d.bestRound) d.bestRound = r;
    if (r > RULES.campaignRounds && r > d.bestEndless) d.bestEndless = r;
    if (r >= RULES.snowboxUnlockRound && !d.snowboxUnlocked) { d.snowboxUnlocked = true; out.snowbox = true; }
    const marks = [[10, 'round10'], [25, 'round25'], [26, 'snowbox'], [40, 'lakeMap'], [50, 'round50'], [50, 'candyMap'], [60, 'ranchMap'], [100, 'round100']];
    for (const [n, id] of marks) if (r >= n && this.unlock(id)) out.achievements.push(id);
    this.save();
    return out;
  }

  mapUnlocked(id) { const m = MAPS[id]; return !!m && this.data.bestRound >= (m.unlockRound || 0); }

  saveCampaign(state) { this.data.campaign = state; this.save(); }
  loadCampaign() { return this.data.campaign; }
  clearCampaign() { this.data.campaign = null; this.save(); }

  setSetting(k, v) { this.data.settings[k] = v; this.save(); }
}
