// Sound effects and music, synthesized live with Web Audio (no audio files).
// The game works the same with sound off or unsupported.

export class Audio {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null; this.master = null; this.sfxGain = null; this.musicGain = null;
    this.lastPlayed = {};
    this.musicOn = false; this.nextNote = 0; this.step = 0; this.timer = null;
  }

  // Must be called from a user gesture (iOS Safari rule).
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain(); this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain(); this.musicGain.connect(this.master);
      this.apply();
    } catch { this.ctx = null; }
  }

  apply() {
    if (!this.ctx) return;
    const s = this.settings;
    this.master.gain.value = s.muted ? 0 : 1;
    this.sfxGain.gain.value = s.sfx * 0.6;
    this.musicGain.gain.value = s.music * 0.35;
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  tone(freq, dur, type = 'sine', vol = 0.3, when = 0, dest, glide) {
    const c = this.ctx; const t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfxGain); o.start(t); o.stop(t + dur + 0.05);
  }

  noise(dur, vol = 0.3, freq = 1200, q = 0.8, when = 0) {
    const c = this.ctx; const t = c.currentTime + when;
    const len = Math.ceil(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.sfxGain); src.start(t);
  }

  // Throttle so 50 towers firing doesn't become noise.
  ok(name, gap) {
    const now = performance.now();
    if (this.lastPlayed[name] && now - this.lastPlayed[name] < gap) return false;
    this.lastPlayed[name] = now; return true;
  }

  play(name) {
    if (!this.ctx || this.settings.muted || this.ctx.state !== 'running') return;
    switch (name) {
      case 'dart': if (this.ok(name, 70)) this.noise(0.05, 0.15, 3000, 2); break;
      case 'cookie': if (this.ok(name, 80)) this.tone(900, 0.06, 'triangle', 0.08, 0, null, 1400); break;
      case 'nail': if (this.ok(name, 90)) this.noise(0.06, 0.12, 1800, 3); break;
      case 'snipe': if (this.ok(name, 90)) { this.noise(0.12, 0.3, 700, 0.7); this.tone(160, 0.12, 'square', 0.06); } break;
      case 'punch': if (this.ok(name, 60)) this.tone(130, 0.07, 'sine', 0.2, 0, null, 70); break;
      case 'magic': if (this.ok(name, 120)) { this.tone(1320, 0.18, 'sine', 0.07); this.tone(1760, 0.18, 'sine', 0.05, 0.05); } break;
      case 'boom': if (this.ok(name, 90)) { this.noise(0.35, 0.4, 220, 0.6); this.tone(90, 0.25, 'sine', 0.25, 0, null, 40); } break;
      case 'pop': if (this.ok(name, 35)) this.tone(500 + Math.random() * 400, 0.05, 'triangle', 0.08, 0, null, 220); break;
      case 'place': this.tone(523, 0.08, 'triangle', 0.2); this.tone(784, 0.12, 'triangle', 0.2, 0.06); break;
      case 'upgrade': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.16, i * 0.05)); break;
      case 'sell': this.tone(784, 0.08, 'square', 0.08); this.tone(1175, 0.12, 'square', 0.08, 0.07); break;
      case 'cash': if (this.ok(name, 150)) { this.tone(1568, 0.08, 'square', 0.05); this.tone(2093, 0.1, 'square', 0.05, 0.05); } break;
      case 'deny': this.tone(200, 0.15, 'sawtooth', 0.08, 0, null, 140); break;
      case 'leak': if (this.ok(name, 200)) this.tone(330, 0.25, 'sawtooth', 0.1, 0, null, 165); break;
      case 'roundStart': [392, 523, 659].forEach((f, i) => this.tone(f, 0.15, 'triangle', 0.18, i * 0.08)); break;
      case 'roundEnd': [784, 988, 1175, 1568].forEach((f, i) => this.bell(f, i * 0.09, 0.14)); break;
      case 'boss': for (let i = 0; i < 3; i++) { this.tone(110, 0.35, 'sawtooth', 0.18, i * 0.45); this.tone(104, 0.35, 'sawtooth', 0.12, i * 0.45 + 0.02); } break;
      case 'freeze': this.noise(0.6, 0.3, 4000, 0.5); this.tone(1800, 0.5, 'sine', 0.08, 0, null, 600); break;
      case 'shock': this.tone(70, 0.4, 'sine', 0.35, 0, null, 35); this.noise(0.3, 0.3, 300, 0.5); break;
      case 'victory': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.bell(f, i * 0.16, 0.2)); break;
      case 'defeat': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.18, i * 0.25)); break;
      case 'unlock': [659, 880, 1175, 1568].forEach((f, i) => this.bell(f, i * 0.1, 0.18)); break;
      case 'click': this.tone(1200, 0.03, 'square', 0.04); break;
    }
  }

  bell(f, when = 0, vol = 0.15, dest) {
    this.tone(f, 0.9, 'sine', vol, when, dest);
    this.tone(f * 2.01, 0.5, 'sine', vol * 0.35, when, dest);
    this.tone(f * 3.98, 0.25, 'sine', vol * 0.15, when, dest);
  }

  // ---------------------------------------------------------- music
  // An original, cheerful sleigh-ride loop: bells, pizzicato bass and melody.
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true; this.nextNote = this.ctx.currentTime + 0.1; this.step = 0;
    const tick = () => {
      if (!this.musicOn) return;
      while (this.nextNote < this.ctx.currentTime + 0.25) { this.scheduleStep(this.step, this.nextNote - this.ctx.currentTime); this.step++; this.nextNote += 60 / 132 / 2; }
      this.timer = setTimeout(tick, 60);
    };
    tick();
  }
  stopMusic() { this.musicOn = false; clearTimeout(this.timer); }

  scheduleStep(i, when) {
    if (when < 0) return;
    const bar = Math.floor(i / 8) % 8, beat = i % 8;
    const D = this.musicGain;
    // chord roots: C  Am  F  G  C  Am  Dm G
    const roots = [130.81, 110.0, 87.31, 98.0, 130.81, 110.0, 73.42, 98.0];
    const r = roots[bar];
    if (beat % 2 === 0) this.tone(beat % 4 === 0 ? r : r * 1.5, 0.22, 'triangle', 0.22, when, D);
    // sleigh bells on off-beats
    if (beat % 2 === 1) this.bellNoise(when);
    // melody (original)
    const MEL = [
      [659, 0, 784, 0, 880, 784, 659, 0], [523, 0, 587, 659, 587, 0, 523, 0],
      [698, 0, 659, 0, 587, 523, 587, 0], [784, 0, 0, 0, 659, 0, 587, 0],
      [659, 0, 784, 0, 1047, 988, 880, 0], [784, 0, 659, 0, 523, 0, 587, 0],
      [587, 659, 698, 0, 880, 0, 784, 0], [523, 0, 0, 0, 0, 0, 0, 0],
    ];
    const n = MEL[bar][beat];
    if (n) { this.tone(n, 0.28, 'sine', 0.16, when, D); this.tone(n * 2, 0.18, 'sine', 0.04, when, D); }
  }

  bellNoise(when) {
    const c = this.ctx; const t = c.currentTime + when;
    const len = Math.ceil(c.sampleRate * 0.08);
    const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = c.createGain(); g.gain.value = 0.25;
    src.connect(f); f.connect(g); g.connect(this.musicGain); src.start(t);
  }
}
