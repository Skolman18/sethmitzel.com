// Casino sounds, made on the fly with the Web Audio API (no sound files).
// Browsers only allow sound after a tap or click, so call unlock() from one.
const KEY = 'mitzel-casino:sound';
let ctx = null;

export const soundOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export function setSound(on) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {} }

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// A bell-like note: a sine with two inharmonic partials and a quick decay.
function bell(out, t, freq, dur, gain) {
  for (const [mult, g] of [[1, 1], [2.76, 0.32], [5.4, 0.12]]) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq * mult;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(gain * g, t + 0.006);
    v.gain.exponentialRampToValueAtTime(0.0001, t + dur / mult ** 0.3);
    o.connect(v).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
}
// A coin hitting the pile: two bright clinks a few milliseconds apart.
function coin(out, t, gain) {
  const f = 2300 + Math.random() * 1500;
  for (const [dt, ff] of [[0, f], [0.035 + Math.random() * 0.03, f * 1.19]]) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = ff;
    v.gain.setValueAtTime(0.0001, t + dt);
    v.gain.exponentialRampToValueAtTime(gain, t + dt + 0.003);
    v.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.09);
    o.connect(v).connect(out); o.start(t + dt); o.stop(t + dt + 0.12);
  }
}

// The jackpot: a rising fanfare, a held chord and a cascade of coins.
// level 1 = big win, 2 = bigger, 3 = lucky-number jackpot.
export function jackpot(level = 1, delay = 0) {
  if (!soundOn() || !unlock()) return;
  const out = ctx.createDynamicsCompressor();
  const master = ctx.createGain();
  master.gain.value = 0.55;
  out.connect(master).connect(ctx.destination);
  const t = ctx.currentTime + 0.04 + delay;
  const run = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093];
  run.forEach((f, i) => bell(out, t + i * 0.075, f, 0.7, 0.2));
  let end = t + run.length * 0.075;
  const chord = [1046.5, 1318.5, 1568, 2093];
  chord.forEach((f) => bell(out, end + 0.05, f, 1.8, 0.13));
  if (level >= 3) {   // jackpot: the fanfare again, an octave up, then a second chord
    run.forEach((f, i) => bell(out, end + 0.6 + i * 0.06, f * 2, 0.5, 0.11));
    end += 0.6 + run.length * 0.06;
    [1046.5, 1396.9, 1760, 2093].forEach((f) => bell(out, end + 0.05, f, 2.2, 0.12));
  }
  const coins = [14, 26, 44][Math.min(level, 3) - 1];
  const span = [1.4, 2.0, 2.8][Math.min(level, 3) - 1];
  for (let i = 0; i < coins; i++) coin(out, t + 0.25 + Math.pow(i / coins, 1.25) * span, 0.05 + Math.random() * 0.04);
}

// A big hit: a deep falling thump with a burst of noise on top.
export function boom(delay = 0, size = 1) {
  if (!soundOn() || !unlock()) return;
  const t = ctx.currentTime + 0.02 + delay;
  const out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination);
  const o = ctx.createOscillator(), v = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(160 * size, t);
  o.frequency.exponentialRampToValueAtTime(36, t + 0.5);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(0.95, t + 0.008);
  v.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
  o.connect(v).connect(out); o.start(t); o.stop(t + 0.75);
  // the crack on top
  const len = Math.floor(ctx.sampleRate * 0.25);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const n = ctx.createBufferSource(); n.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
  const ng = ctx.createGain(); ng.gain.value = 0.5;
  n.connect(f).connect(ng).connect(out); n.start(t);
}
// A short bright tick, for counting chips up.
export function tick(delay = 0) {
  if (!soundOn() || !ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), v = ctx.createGain();
  o.type = 'square'; o.frequency.value = 1800 + Math.random() * 400;
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(0.035, t + 0.002);
  v.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + 0.05);
}
// The ball clacking off a diamond or a pocket fret: a short, hard, woody knock.
export function clack(gain = 1) {
  if (!soundOn() || !ctx) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * 0.03);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const n = ctx.createBufferSource(); n.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600 + Math.random() * 900; f.Q.value = 3;
  const v = ctx.createGain(); v.gain.value = 0.5 * gain;
  n.connect(f).connect(v).connect(ctx.destination); n.start(t);
  const o = ctx.createOscillator(), og = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = 900 + Math.random() * 300;
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(0.12 * gain, t + 0.002);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(og).connect(ctx.destination); o.start(t); o.stop(t + 0.06);
}
