// ELF DEFENSE — app controller: screens, HUD, input, saving, and the game loop.
import { Game, STEP } from './engine.js?v=8';
import { TOWERS, TOWER_ORDER, ENEMIES, TARGETING, RULES } from './config.js';
import { ROUND_NOTES, getRound } from './rounds.js';
import { upgradeState, sellValue, baseStats } from './towers.js';
import { loadScenery } from './board.js?v=3';
import { Renderer, towerPortrait } from './render.js?v=23';
import { enemySprite, PATH_COLORS, loadArt } from './sprites.js?v=22';
import { TOWER_INFO, TRAITS, quickMatchup } from './towerinfo.js?v=2';
import { topScores, startRun, sendRound, postRun, scoreFor, cleanName } from './leaderboard.js?v=2';
import { Audio } from './audio.js';
import { Store, ACHIEVEMENTS, MAP_ACH } from './storage.js';
import { MAPS, MAP_ORDER, PATH_LENGTH, pointAt } from './map.js';

const $ = (id) => document.getElementById(id);
const ICON = {
  lock: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10zm2.5 0h5V7a2.5 2.5 0 0 0-5 0z"/></svg>',
  sound: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  mute: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
const store = new Store();
const audio = new Audio(store.data.settings);
const renderer = new Renderer($('cv'));
renderer.quality = store.data.settings.effects;

const S = {
  game: null, mode: 'campaign', placing: null, ghost: null, selected: null,
  speed: 1, paused: false, autoPaused: false, modalOpen: false,
  last: 0, acc: 0, layout: '', hud: {}, insSig: '', shopSig: '', down: null,
  sellArm: false, rotHintDone: false, snow: { type: 'basic', count: 20, hp: 1, speed: 1, gap: 0.4, preset: 'custom' },
};

const fmt = (n) => (n === Infinity ? '∞' : Math.floor(n).toLocaleString('en-US'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ layout
function layout() {
  const w = window.innerWidth, h = window.innerHeight;
  const short = Math.min(w, h);
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  let cls;
  if (short <= 540 || (coarse && short <= 600)) cls = h > w ? 'lay-port' : 'lay-land';
  else cls = w < 1100 ? 'lay-tab' : 'lay-desk';
  if (cls !== S.layout) { document.body.className = cls; document.body.classList.toggle('has-sel', !!S.selected); S.layout = cls; S.insSig = ''; }
  sizeCanvas();
}
function sizeCanvas() {
  const st = $('stage');
  if ($('game').hidden) return;
  const r = st.getBoundingClientRect();
  if (r.width < 10 || r.height < 10) return;
  renderer.resize(r.width, r.height, window.devicePixelRatio || 1, r.height > r.width * 1.12);
}
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 250));
new ResizeObserver(() => sizeCanvas()).observe($('stage'));
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// ------------------------------------------------------------------ menu
function showMenu() {
  if (S.game && S.mode === 'campaign' && S.game.phase === 'build') store.saveCampaign(campaignSave(S.game));
  S.game = null; S.selected = null; S.placing = null; document.body.classList.remove('placing');
  $('game').hidden = true; $('menu').hidden = false;
  audio.stopMusic();
  const d = store.data;
  $('bestRound').textContent = d.bestRound;
  $('bestEndless').textContent = d.bestEndless ? d.bestEndless : '—';
  $('achCount').textContent = `${Object.keys(d.achievements).length}/${ACHIEVEMENTS.length}`;
  const save = store.loadCampaign();
  $('btnContinue').hidden = !save;
  if (save) $('continueInfo').textContent = `· ${(MAPS[save.map] || MAPS.village).name}, round ${save.round + 1}`;
  const sb = $('btnSnowbox');
  sb.classList.toggle('locked', !d.snowboxUnlocked);
  $('snowboxNote').textContent = d.snowboxUnlocked ? 'Unlimited money. Spawn anything.' : `Reach round ${RULES.snowboxUnlockRound} to unlock`;
  menuSnow.start();
}

const menuSnow = {
  raf: 0, flakes: [], balls: [],
  start() {
    cancelAnimationFrame(this.raf);
    const cv = $('menuBg'); const c = cv.getContext('2d');
    const fit = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; c.setTransform(d, 0, 0, d, 0, 0); };
    fit();
    this.flakes = Array.from({ length: 110 }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 1 + Math.random() * 2.6, v: 15 + Math.random() * 40, w: Math.random() * 6 }));
    let last = performance.now();
    const tick = (ts) => {
      if ($('menu').hidden) return;
      if (cv.width !== Math.round(innerWidth * Math.min(2, devicePixelRatio || 1))) fit();
      const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
      c.clearRect(0, 0, innerWidth, innerHeight);
      // distant hills
      c.fillStyle = 'rgba(255,255,255,.10)';
      c.beginPath(); c.moveTo(0, innerHeight);
      for (let x = 0; x <= innerWidth; x += 40) c.lineTo(x, innerHeight * 0.82 + Math.sin(x / 140) * 26);
      c.lineTo(innerWidth, innerHeight); c.fill();
      c.fillStyle = 'rgba(255,255,255,.95)';
      c.beginPath(); c.moveTo(0, innerHeight);
      for (let x = 0; x <= innerWidth; x += 40) c.lineTo(x, innerHeight * 0.9 + Math.sin(x / 90 + 2) * 18);
      c.lineTo(innerWidth, innerHeight); c.fill();
      c.fillStyle = 'rgba(255,255,255,.85)';
      for (const f of this.flakes) {
        f.y += f.v * dt; f.w += dt; f.x += Math.sin(f.w) * 10 * dt;
        if (f.y > innerHeight + 4) { f.y = -4; f.x = Math.random() * innerWidth; }
        c.beginPath(); c.arc(f.x, f.y, f.r, 0, Math.PI * 2); c.fill();
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  },
};

$('btnNew').onclick = () => {
  audio.unlock(); audio.play('click');
  const go = () => mapPicker('campaign');
  if (store.loadCampaign()) confirmModal('Start a new campaign?', 'Your saved campaign will be replaced.', 'Start new', go);
  else go();
};
$('btnContinue').onclick = () => { audio.unlock(); audio.play('click'); startGame('campaign', store.loadCampaign()); };
$('btnSnowbox').onclick = () => {
  audio.unlock();
  if (!store.data.snowboxUnlocked) {
    audio.play('deny');
    modal(`<h2>Snowbox is locked</h2><p>Survive to <b>round ${RULES.snowboxUnlockRound}</b> in the campaign to unlock Snowbox Mode, a sandbox with unlimited money where you can spawn any snowball and test any tower combo.</p><div class="actions"><button class="btn btn-primary" data-close>OK</button></div>`);
    return;
  }
  audio.play('click'); mapPicker('snowbox');
};
$('btnHow').onclick = () => { audio.unlock(); howToModal(); };
$('btnGuide').onclick = () => { audio.unlock(); guideModal(); };
// Any "More" / "How to use it" link opens the guide at that figurine.
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-guide]');
  if (b) { e.preventDefault(); e.stopPropagation(); guideModal(b.dataset.guide); }
}, true);
$('btnBoard').onclick = () => { audio.unlock(); leaderboardModal(); };
$('btnAch').onclick = () => { audio.unlock(); achModal(); };
$('btnSettings').onclick = () => { audio.unlock(); settingsModal(); };

// ------------------------------------------------------------------ game start
function startGame(mode, save, mapId = 'village') {
  S.mode = mode;
  const g = new Game({ mode, map: save ? save.map : mapId });
  if (save) g.load(save);
  if (mode === 'campaign') openRun(g, save);
  S.game = g; S.selected = null; S.placing = null; document.body.classList.remove('placing'); S.ghost = null; S.speed = 1; S.paused = false;
  S.acc = 0; S.auto = 0; S.insSig = ''; S.shopSig = ''; S.hud = {};
  hookGame(g);
  $('menu').hidden = true; $('game').hidden = false;
  $('modeTag').hidden = mode !== 'snowbox';
  $('btnSnowPanel').hidden = mode !== 'snowbox';
  updateAutoButtons();
  $('snowPanel').hidden = true;
  $('bossbar').hidden = true;
  $('btnSpeed').textContent = '1×';
  $('btnPause').textContent = '❚❚';
  buildShop();
  renderInspect();
  layout();
  audio.startMusic();
  if (mode === 'snowbox') {
    if (S.layout !== 'lay-port') banner('Snowbox Mode', 'Unlimited money, every tower unlocked. Use the Spawn panel to send any snowball you like. Nothing here affects your campaign.', 4200);
    openSnowPanel();
  } else if (!save) {
    banner('Round 1', ROUND_NOTES[1], 0);
  } else {
    banner(`Round ${g.round + 1}`, 'Welcome back! Your defenses are right where you left them.', 3500);
  }
}

function hookGame(g) {
  g.on('verifyRound', (v) => queueRound(v));
  g.on('pop', (e) => {
    audio.play('pop');
    if (S.mode === 'campaign') {
      if (store.unlock('firstPop')) achToast('firstPop');
      if (e.boss && !e.def.jack && store.unlock('firstBoss')) achToast('firstBoss');
    }
  });
  g.on('shoot', (t) => {
    const map = { dart: 'dart', melter: 'nail', sniper: 'snipe', ninja: 'cookie', gingerbread: 'cookie', present: null, candy: 'dart', wrap: 'cookie', reindeer: 'magic', workshop: 'dart', kris: 'punch' };
    const s = map[t.type]; if (s) audio.play(s);
  });
  g.on('boom', () => audio.play('boom'));
  g.on('shockwave', () => audio.play('shock'));
  g.on('storm', () => audio.play('magic'));
  g.on('leak', ({ cost }) => { audio.play('leak'); flashStat('lives'); renderer.shake = Math.max(renderer.shake, Math.min(1, cost / 40)); });
  g.on('boss', (e) => {
    audio.play('boss');

  });
  g.on('jackFreeze', () => { audio.play('freeze'); });

  g.on('jackDefeated', () => {
    if (S.mode === 'campaign' && store.unlock('jack')) achToast('jack');
    renderer.shake = 1;
  });
  g.on('roundEnd', ({ round, bonus }) => {
    audio.play('roundEnd');
    if (S.mode !== 'campaign') return;
    const res = store.recordRound(round, 'campaign', g.mapId);
    store.saveCampaign(campaignSave(g));
    toast(`<b>Round ${round} complete!</b> +$${fmt(bonus)}`);
    while (pendingAch.length) achToast(pendingAch.shift());
    for (const id of res.achievements) if (id !== 'snowbox' && !Object.values(MAP_ACH).includes(id)) achToast(id);
    if (res.snowbox) snowboxUnlockedModal();
    if (res.newMap) setTimeout(() => newMapModal(res.newMap), res.snowbox ? 400 : 0);
    if (!res.snowbox && !res.newMap) nextRoundBanner(round + 1);
    armAuto(round + 1);
    if (round === RULES.campaignRounds) { /* victory handled by its own event */ }
  });
  g.on('victory', () => {
    audio.play('victory');
    store.recordRound(RULES.campaignRounds, 'campaign', g.mapId);
    g.endless = true; store.saveCampaign(campaignSave(g));
    setTimeout(() => victoryModal(), 600);
  });
  g.on('gameOver', (r) => {
    audio.play('defeat');
    store.clearCampaign();
    S.paused = true;
    const best = store.data.bestRound;
    setTimeout(() => modal(`<div class="ribbon" aria-hidden="true"></div><h2>The snowballs reached the workshop!</h2>
      <p>You held the North Pole until <b>round ${r}</b>. ${r - 1 >= best ? 'That\'s your best yet!' : `Your best is round ${best}.`}</p>
      ${postScoreHtml(scoreFor(g, r))}
      <p class="small">Tip: mix tower types. Ice armor needs heat, blasts, magic, or armor-cracking upgrades. Camo needs Ninja Elves or camo sight. Bosses need big damage early on the path.</p>
      <div class="actions two"><button class="btn btn-primary" id="mRetry">Try again</button><button class="btn" id="mMenu">Main menu</button></div>`, {
      mRetry: () => startGame('campaign', null, g.mapId), mMenu: () => showMenu(),
    }, true) || wirePostScore(scoreFor(g, r), r, g.mapId, { a: 'Try again', fa: () => startGame('campaign', null, g.mapId), b: 'Main menu', fb: () => showMenu() }), 700);
  });
  g.on('money', () => {});
}

// ------------------------------------------------------------------ shop
const portraitCache = {};
function portrait(type, tiers = [0, 0, 0], size = 96) {
  const key = type + tiers.join('') + size;
  if (!portraitCache[key]) portraitCache[key] = towerPortrait(type, tiers, size);
  const src = portraitCache[key];
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  cv.getContext('2d').drawImage(src, 0, 0);
  return cv;
}

function buildShop() {
  const shop = $('shop');
  shop.innerHTML = '<div class="shop-title">North Pole Defenders</div>';
  for (const k of TOWER_ORDER) {
    const def = TOWERS[k];
    const b = document.createElement('button');
    b.className = 'tw'; b.dataset.type = k; b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', `${def.name}, $${def.cost}`);
    b.appendChild(portrait(k, [0, 0, 0], 72));
    b.insertAdjacentHTML('beforeend', `<span class="nm">${esc(def.name)}</span><span class="pr">$${fmt(def.cost)}</span><span class="lk" hidden>${ICON.lock}</span>`);
    b.onclick = () => selectShop(k);
    b.onmouseenter = (e) => showTip(b, `<b>${esc(def.name)}</b><span class="c">$${fmt(def.cost)}</span><br>${esc(TOWER_INFO[k].does)}${S.game && !S.game.isUnlocked(k) ? `<i>Unlocks at round ${def.unlock}</i>` : ''}`);
    b.onmouseleave = hideTip;
    shop.appendChild(b);
  }
  updateShop(true);
}

function updateShop(force) {
  const g = S.game; if (!g) return;
  const sig = Math.floor(g.money) + '|' + g.round + '|' + S.placing;
  if (!force && sig === S.shopSig) return;
  S.shopSig = sig;
  for (const b of $('shop').querySelectorAll('.tw')) {
    const k = b.dataset.type, def = TOWERS[k];
    const locked = !g.isUnlocked(k);
    b.classList.toggle('locked', locked);
    b.classList.toggle('poor', !locked && !g.canAfford(def.cost));
    b.classList.toggle('sel', S.placing === k);
    b.querySelector('.lk').hidden = !locked;
    b.querySelector('.pr').textContent = locked ? `Round ${def.unlock}` : (S.mode === 'snowbox' ? 'Free' : '$' + fmt(def.cost));
  }
}

function selectShop(k) {
  audio.unlock();
  const g = S.game, def = TOWERS[k];
  if (!g.isUnlocked(k)) { audio.play('deny'); toast(`<b>${esc(def.name)}</b> unlocks at round ${def.unlock}. ${esc(quickMatchup(k) || TOWER_INFO[k].does)}. <button class="linkbtn" data-guide="${k}">More</button>`, 4500); return; }
  if (S.placing === k) { cancelPlace(); return; }
  if (!g.canAfford(def.cost)) { audio.play('deny'); toast(`Not enough money for ${def.name} ($${fmt(def.cost)}).`); return; }
  audio.play('click');
  S.placing = k; S.ghost = null; deselect(); hideBanner();
  const touch = S.layout === 'lay-port' || S.layout === 'lay-land' || window.matchMedia('(pointer: coarse)').matches;
  $('placeBar').hidden = false;
  document.body.classList.add('placing'); document.body.classList.remove('pb-top');
  $('btnPlace').hidden = true;
  $('placeText').innerHTML = `<b>${esc(def.name)}</b>: ${esc(quickMatchup(k) || TOWER_INFO[k].does)}. ${touch ? 'Tap the map to place it.' : 'Click the map to place it · Esc to cancel.'} <button class="linkbtn" data-guide="${k}">More</button>`;
  updateShop(true);
}

function cancelPlace() {
  S.placing = null; S.ghost = null;
  $('placeBar').hidden = true;
  document.body.classList.remove('placing');
  updateShop(true);
}
$('btnCancelPlace').onclick = cancelPlace;
// Any touch on the board clears an information banner so it never hides where you want to build.
$('stage').addEventListener('pointerdown', (e) => {
  if (!$('banner').hidden) hideBanner();
  // Landscape phones: the place bar jumps to whichever half of the board you're not touching.
  if (S.placing) document.body.classList.toggle('pb-top', e.clientY > window.innerHeight * 0.55);
}, true);
$('btnPlace').onclick = () => { if (S.ghost) tryPlace(S.ghost.x, S.ghost.y); };

const REASONS = { path: "Can't build on the path.", decor: "Something's in the way there.", tower: 'Too close to another tower.', edge: 'Too close to the edge.', money: 'Not enough money.', locked: 'That tower is still locked.' };

function tryPlace(x, y) {
  const g = S.game, k = S.placing;
  const res = g.place(k, x, y);
  if (!res.ok) { audio.play('deny'); toast(REASONS[res.reason] || 'Can\'t place there.'); return false; }
  audio.play('place');
  autosave();
  cancelPlace();
  return true;
}

// ------------------------------------------------------------------ input
const cv = $('cv');
function evPos(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function towerAt(w) {
  let best = null, bd = Infinity;
  for (const t of S.game.towers) { const d = Math.hypot(t.x - w.x, t.y - w.y); if (d < t.r + 10 && d < bd) { bd = d; best = t; } }
  return best;
}
cv.addEventListener('pointerdown', (e) => {
  audio.unlock();
  S.down = { ...evPos(e), id: e.pointerId, type: e.pointerType };
});
cv.addEventListener('pointermove', (e) => {
  if (!S.game) return;
  const p = evPos(e);
  const w = renderer.screenToWorld(p.x, p.y);
  if (e.pointerType === 'mouse') {
    if (S.placing) S.ghost = { type: S.placing, x: w.x, y: w.y, ok: !S.game.placeReason(S.placing, w.x, w.y) };
    else cv.style.cursor = towerAt(w) ? 'pointer' : 'default';
  } else if (S.placing && S.down) {
    // Drag a finger to slide the ghost around.
    S.ghost = { type: S.placing, x: w.x, y: w.y, ok: !S.game.placeReason(S.placing, w.x, w.y) };
    updatePlaceButton();
  }
});
cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && S.placing) S.ghost = null; });
cv.addEventListener('pointerup', (e) => {
  if (!S.game || !S.down) return;
  const p = evPos(e);
  const moved = Math.hypot(p.x - S.down.x, p.y - S.down.y);
  const type = S.down.type; S.down = null;
  const w = renderer.screenToWorld(p.x, p.y);
  if (S.placing) {
    if (type === 'mouse') { if (moved < 12) tryPlace(w.x, w.y); return; }
    // Touch: first tap positions the ghost; tapping it again (or Place) builds.
    const prev = S.ghost;
    if (prev && moved < 12 && Math.hypot(prev.x - w.x, prev.y - w.y) < 26 && prev.ok) { tryPlace(prev.x, prev.y); return; }
    S.ghost = { type: S.placing, x: w.x, y: w.y, ok: !S.game.placeReason(S.placing, w.x, w.y) };
    updatePlaceButton();
    return;
  }
  if (moved > 14) return;
  const t = towerAt(w);
  if (t) { audio.play('click'); select(t); } else deselect();
});
cv.addEventListener('contextmenu', (e) => { e.preventDefault(); if (S.placing) cancelPlace(); else deselect(); });

function updatePlaceButton() {
  const g = S.game, gh = S.ghost; if (!gh) return;
  const def = TOWERS[gh.type];
  const why = g.placeReason(gh.type, gh.x, gh.y);
  $('btnPlace').hidden = false;
  $('btnPlace').disabled = !!why;
  $('btnPlace').textContent = why ? 'Blocked' : `Place · $${S.mode === 'snowbox' ? 0 : fmt(def.cost)}`;
  $('placeText').textContent = why ? REASONS[why] : 'Tap Place, or tap the ghost again.';
}

window.addEventListener('keydown', (e) => {
  if (!S.game || S.modalOpen) { if (e.key === 'Escape' && S.modalOpen) closeModal(); return; }
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'Escape') { if (S.placing) cancelPlace(); else deselect(); }
  else if (e.key === ' ') { e.preventDefault(); startRound(); }
  else if (e.key === 'p' || e.key === 'P') togglePause();
  else if (e.key === 'f' || e.key === 'F') cycleSpeed();
  else if (/^[1-9]$/.test(e.key)) { const k = TOWER_ORDER[+e.key - 1]; if (k) selectShop(k); }
  else if (e.key === '0') selectShop(TOWER_ORDER[9]);
  else if (e.key === '-') selectShop(TOWER_ORDER[10]);
  else if (e.key === '=') selectShop(TOWER_ORDER[11]);
  else if (S.selected && ['q', 'w', 'e'].includes(e.key.toLowerCase())) doUpgrade('qwe'.indexOf(e.key.toLowerCase()));
});

// ------------------------------------------------------------------ inspect
function select(t) { S.selected = t; S.sellArm = false; S.insSig = ''; if (S.placing) cancelPlace(); renderInspect(); }
function deselect() { if (!S.selected) return; S.selected = null; S.insSig = ''; renderInspect(); }

function statRows(t) {
  const s = t.s || baseStats(t.type, t.tiers);
  const rows = [];
  if (s.attacks || s.aura || s.beam) {
    const dmg = s.dmg ? (s.dmg % 1 ? s.dmg.toFixed(1) : s.dmg) + (s.count > 1 ? `×${s.count}` : '') + (s.shots > 1 ? `×${s.shots}` : '') : (s.aura?.dps ? s.aura.dps + '/s' : '—');
    rows.push(['Damage', dmg], ['Range', s.range > 2000 ? 'Map' : Math.round(s.range)], ['Speed', s.attacks ? (1 / s.cd).toFixed(1) + '/s' : '—'], ['Pierce', s.kind === 'lob' ? s.blastCap : s.kind === 'hitscan' ? 1 : s.ring ? 'All' : Math.round(s.pierce)]);
  } else {
    if (s.incomeTick) rows.push(['Serving', '$' + s.incomeTick.amt], ['Every', s.incomeTick.every + 's']);
    if (s.present) rows.push(['Gifts', '$' + s.present.amt], ['Every', s.present.every.toFixed(1) + 's']);
    rows.push(['Round $', '$' + fmt(s.roundIncome || 0)]);
    rows.push(['Range', Math.round(s.range)]);
  }
  return rows.slice(0, 4);
}

function renderInspect() {
  const box = $('inspect');
  const t = S.selected, g = S.game;
  document.body.classList.toggle('has-sel', !!(t && g && g.towers.includes(t)));
  if (!t || !g || !g.towers.includes(t)) { box.hidden = true; box.innerHTML = ''; S.insSig = ''; return; }
  // Only rebuild when something visible changes (not on every coin), so
  // buttons never get swapped out from under a click.
  const afford = [0, 1, 2].map((i) => { const st = upgradeState(t.type, t.tiers, i); return st.ok ? (g.canAfford(st.cost) ? 'y' : 'n') : st.reason; }).join('');
  const sig = t.tiers.join('') + '|' + afford + '|' + t.target + '|' + S.sellArm + '|' + S.layout + '|' + (t.s ? [t.s.cd, t.s.range, t.s.dmg, t.s.pierce].join(',') : '');
  if (sig === S.insSig) {
    const k = box.querySelector('.tier');
    if (k) { const txt = `Upgrades ${t.tiers.join('-')} · ${t.kills || 0} snowballs`; if (k.textContent !== txt) k.textContent = txt; }
    return;
  }
  const firstOpen = box.hidden;
  S.insSig = sig;
  const def = TOWERS[t.type];
  const collapsed = box.classList.contains('collapsed') && !firstOpen;
  box.hidden = false;
  box.classList.toggle('collapsed', collapsed);
  const stats = statRows(t).map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  const tgt = (t.s?.attacks || t.s?.beam) ? `<div class="targeting" role="group" aria-label="Targeting">${TARGETING.map((m) => `<button data-t="${m.id}" class="${t.target === m.id ? 'on' : ''}">${m.label}</button>`).join('')}</div>` : '';
  const paths = def.paths.map((p, i) => {
    const st = upgradeState(t.type, t.tiers, i);
    const pips = Array.from({ length: 5 }, (_, k) => `<i class="${k < t.tiers[i] ? 'on' : ''}"></i>`).join('');
    let body;
    if (st.reason === 'max') body = `<div class="closed">★ Maxed out</div>`;
    else if (st.reason === 'crosspath') body = `<div class="closed">Path closed: only one path can go past tier ${RULES.crossTierCap}.</div>`;
    else {
      const poor = !g.canAfford(st.cost);
      body = `<button class="upbtn ${poor ? 'poor' : ''}" data-p="${i}" ${poor ? 'aria-disabled="true"' : ''}><span class="un"><span>${esc(st.up.name)}</span><span class="uc">${S.mode === 'snowbox' ? 'Free' : '$' + fmt(st.cost)}</span></span><span class="ud">${esc(st.up.desc)}</span></button>`;
    }
    const owned = t.tiers[i] ? `<div class="owned">Has: ${def.paths[i].ups.slice(0, t.tiers[i]).map((u) => esc(u.name)).join(', ')}</div>` : '';
    return `<div class="path" style="--pc:${PATH_COLORS[i]}"><div class="ph"><span>${esc(p.name)}</span><span class="pips">${pips}</span></div>${body}${S.layout === 'lay-port' ? '' : owned}</div>`;
  }).join('');
  const sv = sellValue(t);
  box.innerHTML = `<button class="grab" aria-label="Collapse or expand"></button>
    <div class="ins-head"><span class="pc"></span><div><h2>${esc(def.name)}</h2><div class="tier">Upgrades ${t.tiers.join('-')} · ${t.kills || 0} snowballs</div><p class="ins-what">${esc(TOWER_INFO[t.type].does)} <button class="linkbtn" data-guide="${t.type}">How to use it</button></p></div><button class="x" aria-label="Close">✕</button></div>
    <div class="ins-body"><div class="stats">${stats}</div>${tgt}<div class="paths">${paths}</div>
    <div class="sellrow"><button class="sellbtn ${S.sellArm ? 'confirm' : ''}">${S.sellArm ? `Tap again to sell for $${fmt(sv)}` : `Sell for $${fmt(sv)}`}</button></div></div>`;
  box.querySelector('.ins-head').replaceChild(portrait(t.type, t.tiers, 96), box.querySelector('.pc'));
  box.querySelector('.x').onclick = () => deselect();
  box.querySelector('.grab').onclick = () => { box.classList.toggle('collapsed'); };
  box.querySelectorAll('.targeting button').forEach((b) => b.onclick = () => { g.setTargeting(t, b.dataset.t); audio.play('click'); autosave(); renderInspect(); });
  box.querySelectorAll('.upbtn').forEach((b) => {
    b.onclick = () => doUpgrade(+b.dataset.p);
    b.onmouseenter = () => { const st = upgradeState(t.type, t.tiers, +b.dataset.p); if (st.up) showTip(b, `<b>Tier ${t.tiers[+b.dataset.p] + 1}: ${esc(st.up.name)}</b><span class="c">$${fmt(st.cost)}</span><br>${esc(st.up.desc)}`); };
    b.onmouseleave = hideTip;
  });
  const sb = box.querySelector('.sellbtn');
  sb.onclick = () => {
    if (!S.sellArm) { S.sellArm = true; renderInspect(); setTimeout(() => { if (S.sellArm) { S.sellArm = false; renderInspect(); } }, 3000); return; }
    const v = g.sell(t); audio.play('sell'); toast(`Sold ${def.name} for $${fmt(v)}`);
    S.sellArm = false; S.selected = null; autosave(); renderInspect();
  };
}

function doUpgrade(p) {
  const g = S.game, t = S.selected;
  if (!t) return;
  const res = g.upgrade(t, p);
  hideTip();
  if (!res.ok) {
    audio.play('deny');
    toast(res.reason === 'money' ? `Need $${fmt(res.cost - g.money)} more.` : res.reason === 'crosspath' ? `Only one path can go past tier ${RULES.crossTierCap}.` : 'That path is maxed.');
    return;
  }
  audio.play('upgrade');
  autosave();
  S.insSig = ''; renderInspect();
}

// ------------------------------------------------------------------ HUD / controls
function startRound() {
  const g = S.game; if (!g) return;
  audio.unlock();
  if (g.phase === 'wave' && S.mode !== 'snowbox') return;
  if (S.paused) togglePause();
  S.auto = 0;
  if (S.mode === 'campaign') store.saveCampaign(campaignSave(g)); // snapshot before the wave
  const next = g.round + 1;
  if (g.verified && g.verified.seed == null) { // the leaderboard never answered
    g.verified = null; g.vlog = []; RUN.problem = 'This game couldn\'t reach the leaderboard when it started, so it won\'t be ranked.';
  }
  const selIdx = S.selected ? g.towers.indexOf(S.selected) : -1;
  if (!g.startRound()) return;
  if (selIdx >= 0) S.selected = g.towers[selIdx] || null; // the board is rebuilt at the start of a checked round
  audio.play('roundStart');
  clearPopups(); // nothing covers the board while a round is being played
}
function clearPopups() {
  hideBanner(); clearTimeout(bannerTimer);
  $('toasts').innerHTML = '';
  hideTip();
}
// Shown between rounds; it goes away the moment the next round starts.
function nextRoundBanner(next) {
  if (S.mode !== 'campaign') return;
  const def = getRound(next);
  const bosses = def.groups.filter((x) => ENEMIES[x.type].boss);
  const title = next === RULES.campaignRounds ? 'Next: FINAL ROUND' : `Next: Round ${next}`;
  if (ROUND_NOTES[next]) banner(title, ROUND_NOTES[next], 0);
  else if (bosses.length) banner(title, `Boss incoming: ${ENEMIES[bosses[0].type].name}. Set some towers to Strongest.`, 0);
  else if (next > RULES.campaignRounds && next % 10 === 1) banner(`Endless · Round ${next}`, 'Snowballs keep getting tougher and faster. How far can you go?', 0);
}
// Auto-start: counts down between rounds, then starts the next one. It never starts
// round 1 or a freshly loaded campaign, and it waits while you're building.
const AUTO_WAIT = 4, AUTO_WAIT_NOTE = 8; // seconds; longer when there's a warning to read
function autoOn() { return S.mode === 'campaign' && store.data.settings.autoStart; }
function armAuto(next) {
  if (!autoOn()) { S.auto = 0; return; }
  const boss = getRound(next).groups.some((x) => ENEMIES[x.type].boss);
  S.autoFull = ROUND_NOTES[next] || boss ? AUTO_WAIT_NOTE : AUTO_WAIT;
  S.auto = S.autoFull;
}
function tickAuto(dt) {
  if (!S.auto || S.game.phase !== 'build') return;
  if (S.placing) { S.auto = S.autoFull; return; }
  S.auto = Math.max(0, S.auto - dt);
  if (!S.auto) startRound();
}
// Any tap or key press means you're still busy, so the countdown starts over.
for (const ev of ['pointerdown', 'keydown']) $('game').addEventListener(ev, () => { if (S.auto) S.auto = S.autoFull; }, true);
function setAuto(on) {
  store.setSetting('autoStart', on);
  updateAutoButtons();
  const g = S.game;
  if (g && g.phase === 'build' && g.round > 0) armAuto(g.round + 1); else S.auto = 0;
}
function updateAutoButtons() {
  const on = store.data.settings.autoStart;
  for (const b of [$('btnAuto'), $('fabAuto')]) {
    b.hidden = S.mode !== 'campaign';
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  }
}
function toggleAuto() {
  audio.unlock(); audio.play('click');
  setAuto(!store.data.settings.autoStart);
  toast(store.data.settings.autoStart ? 'Auto-start is on. Rounds start by themselves after a short countdown.' : 'Auto-start is off.');
}
$('btnAuto').onclick = toggleAuto;
$('fabAuto').onclick = toggleAuto;
$('btnStart').onclick = startRound;
$('fabStart').onclick = startRound;
function togglePause() {
  S.paused = !S.paused; S.autoPaused = false;
  $('btnPause').textContent = S.paused ? '▶' : '❚❚';
  $('btnPause').classList.toggle('on', S.paused);
  if (S.paused) banner('Paused', 'Press ▶ to keep defending.', 0); else hideBanner();
}
$('btnPause').onclick = () => { audio.unlock(); togglePause(); };
function cycleSpeed() { S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 3 : 1; $('btnSpeed').textContent = S.speed + '×'; $('btnSpeed').classList.toggle('on', S.speed > 1); audio.play('click'); }
$('btnSpeed').onclick = cycleSpeed;
function updateMuteIcon() { $('btnMute').innerHTML = store.data.settings.muted ? ICON.mute : ICON.sound; }
$('btnMute').onclick = () => { audio.unlock(); store.setSetting('muted', !store.data.settings.muted); audio.apply(); updateMuteIcon(); };
updateMuteIcon();
$('btnMenu').onclick = () => { audio.unlock(); pauseMenu(); };
$('btnSnowPanel').onclick = () => { $('snowPanel').hidden ? openSnowPanel() : ($('snowPanel').hidden = true); };

function flashStat(which) {
  const el = which === 'lives' ? $('livesVal').parentElement : $('moneyVal').parentElement;
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}

function updateHud() {
  const g = S.game; const h = S.hud;
  const money = Math.floor(g.money);
  if (h.money !== money) {
    const el = $('moneyVal'); el.textContent = S.layout === 'lay-port' && g.money >= 100000 && g.money !== Infinity ? (g.money >= 1e6 ? (g.money / 1e6).toFixed(2) + 'M' : Math.floor(g.money / 1000) + 'k') : fmt(g.money);
    if (h.money !== undefined) { el.parentElement.classList.toggle('down', money < h.money); flashStat('money'); }
    h.money = money;
  }
  if (h.lives !== g.lives) { $('livesVal').textContent = fmt(g.lives); h.lives = g.lives; }
  const rtxt = S.mode === 'snowbox' ? (g.round || '—') : (g.round > RULES.campaignRounds ? `${g.round}` : `${g.round}/${RULES.campaignRounds}`);
  if (h.round !== rtxt) { $('roundVal').textContent = rtxt; h.round = rtxt; }
  const wave = g.phase === 'wave';
  const label = S.mode === 'snowbox' ? `Send Round ${g.round + 1} ▶` : wave ? 'Defending…' : S.auto ? `Round ${g.round + 1} in ${Math.ceil(S.auto)}` : `Start Round ${g.round + 1} ▶`;
  if (h.start !== label) {
    h.start = label;
    for (const b of [$('btnStart'), $('fabStart')]) {
      b.disabled = wave && S.mode !== 'snowbox';
      b.classList.toggle('pulse', !wave);
    }
    $('btnStart').textContent = label;
    $('fabStart').textContent = wave && S.mode !== 'snowbox' ? '…' : S.auto ? Math.ceil(S.auto) : '▶';
    $('fabStart').setAttribute('aria-label', label);
  }
  // Boss bar.
  const b = g.bossOnField();
  if (b) {
    $('bossbar').hidden = false;
    const nm = b.def.name + (b.enraged ? ' (ENRAGED)' : '');
    if (h.boss !== nm) { $('bossName').textContent = nm; h.boss = nm; }
    $('bossFill').style.width = Math.max(0, (b.hp / b.maxHp) * 100).toFixed(1) + '%';
  } else if (!$('bossbar').hidden) { $('bossbar').hidden = true; h.boss = null; }
  updateShop();
  if (S.selected) renderInspect();
}

// ------------------------------------------------------------------ banners, toasts, tips
let bannerTimer = 0;
function banner(title, text, ms = 3000) {
  const el = $('banner');
  el.innerHTML = `<h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}`;
  el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  placeBanner(el);
  clearTimeout(bannerTimer);
  if (ms) bannerTimer = setTimeout(hideBanner, ms);
}
// On phones the banner goes wherever it covers the least of the path.
function placeBanner(el) {
  el.style.top = el.style.left = '';
  if (S.layout !== 'lay-port' && S.layout !== 'lay-land') return;
  const st = $('stage').getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  if (!w || st.width < w || st.height < h) return;
  const pts = [];
  for (let d = 0; d <= PATH_LENGTH; d += 20) { const p = pointAt(d); pts.push(renderer.worldToScreen(p.x, p.y)); }
  const pad = 34 * renderer.s; // half the path's width
  const fab = S.layout === 'lay-port' ? { x: st.width - 152, y: st.height - 84 } : null;
  let best = null;
  for (let y = 8; y <= st.height - h - 8; y += 12) for (let x = 8; x <= st.width - w - 8; x += 12) {
    if (fab && x + w > fab.x && y + h > fab.y) continue;
    let n = 0;
    for (const p of pts) if (p.x > x - pad && p.x < x + w + pad && p.y > y - pad && p.y < y + h + pad) n++;
    if (!best || n < best.n) best = { n, x, y };
  }
  if (best) { el.style.top = best.y + 'px'; el.style.left = best.x + w / 2 + 'px'; }
}
function hideBanner() { $('banner').hidden = true; }
function toast(html, ms = 2600) {
  const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = html;
  const box = $('toasts'); box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.remove(), ms);
}
const pendingAch = [];
function achToast(id) {
  if (S.game && S.game.phase === 'wave') { pendingAch.push(id); return; } // shown after the round
  const a = ACHIEVEMENTS.find((x) => x.id === id); if (!a) return;
  audio.play('unlock');
  toast(`<b>Achievement unlocked:</b> ${esc(a.name)}`, 4000);
}
function showTip(anchor, html) {
  if (window.matchMedia('(pointer: coarse)').matches) return;
  const tip = $('tip'); tip.innerHTML = html; tip.hidden = false;
  const r = anchor.getBoundingClientRect(), st = $('stage').getBoundingClientRect();
  const tr = tip.getBoundingClientRect();
  let x = r.left - st.left - tr.width - 10, y = r.top - st.top;
  if (x < 6) x = 6;
  y = Math.max(6, Math.min(st.height - tr.height - 6, y));
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
function hideTip() { $('tip').hidden = true; }

let saveTimer = 0;
function autosave() {
  if (S.mode !== 'campaign' || !S.game || S.game.phase !== 'build') return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { if (S.game && S.game.phase === 'build' && S.mode === 'campaign') store.saveCampaign(campaignSave(S.game)); }, 400);
}

// ------------------------------------------------------------------ modals
let modalHandlers = {};
function modal(html, handlers = {}, blocking = false, cls = '') {
  $('modal').querySelector('.modal-card').className = 'modal-card' + (cls ? ' ' + cls : '');
  $('modalBody').innerHTML = html;
  $('modal').hidden = false; S.modalOpen = true; modalHandlers = handlers;
  $('modal').dataset.blocking = blocking ? '1' : '';
  for (const [id, fn] of Object.entries(handlers)) { const el = document.getElementById(id); if (el) el.onclick = () => { audio.play('click'); closeModal(true); fn(); }; }
  $('modalBody').querySelectorAll('[data-close]').forEach((b) => b.onclick = () => closeModal(true));
}
function closeModal(force) {
  if (!force && $('modal').dataset.blocking) return;
  $('modal').hidden = true; S.modalOpen = false;
  if (S.game && S.pausedForModal) { S.paused = false; S.pausedForModal = false; }
}
$('modal').addEventListener('click', (e) => { if (e.target === $('modal')) closeModal(); });
function confirmModal(title, text, yes, fn) {
  modal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="actions two"><button class="btn btn-primary" id="mYes">${esc(yes)}</button><button class="btn" data-close>Cancel</button></div>`, { mYes: fn });
}
function pauseMenu() {
  const g = S.game;
  if (!S.paused) { S.paused = true; S.pausedForModal = true; }
  modal(`<h2>${S.mode === 'snowbox' ? 'Snowbox' : 'Paused'}</h2>
    <p>${S.mode === 'snowbox' ? 'Sandbox play is never saved and never touches your campaign.' : `Round ${g.round} · $${fmt(g.money)} · ${fmt(g.lives)} lives. Your campaign saves automatically between rounds.`}</p>
    <div class="actions"><button class="btn btn-primary" id="mResume">Resume</button>
    <button class="btn" id="mGuide">Defender guide</button><button class="btn" id="mHow">How to Play</button><button class="btn" id="mSet">Settings</button>
    ${S.mode === 'campaign' ? '<button class="btn" id="mRestart">Restart campaign</button>' : '<button class="btn" id="mReset">Clear all towers</button>'}
    <button class="btn" id="mMenu">Save &amp; main menu</button></div>`, {
    mResume: () => {},
    mGuide: () => guideModal(),
    mHow: () => howToModal(),
    mSet: () => settingsModal(),
    mRestart: () => confirmModal('Restart the campaign?', 'This wipes your current run and starts over at round 1.', 'Restart', () => { store.clearCampaign(); startGame('campaign', null, g.mapId); }),
    mReset: () => { g.towers.length = 0; g.towersDirty = true; S.selected = null; renderInspect(); },
    mMenu: () => {
      if (S.mode === 'campaign' && g.phase === 'wave') { /* the round-start snapshot is already saved */ }
      showMenu();
    },
  });
}
// Real snowball pictures for each snowball type (drawn from the game's own sprites).
const TRAIT_SNOW = { camo: ['camo'], armor: ['armored'], frozen: ['frozen'], crowds: ['basic', 'fast', 'packed'], bosses: ['frostGiant'] };
const snowIconCache = {};
function snowIconURL(id) {
  if (snowIconCache[id]) return snowIconCache[id];
  const N = 96, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d');
  const types = TRAIT_SNOW[id] || ['basic'];
  const spots = types.length === 1 ? [[0.5, 0.5, 1]] : [[0.32, 0.6, 0.62], [0.68, 0.6, 0.62], [0.5, 0.36, 0.62]];
  types.forEach((k, i) => {
    const def = ENEMIES[k], [fx, fy, f] = spots[i];
    const sp = enemySprite(k, def, 4);
    const body = (def.r * 2 + 10) * 4; // fit the snowball itself, not the empty padding
    const sc = (N * 0.92 * f) / body;
    const w = sp.size * sc;
    c.drawImage(sp.cv, N * fx - w / 2, N * fy - w / 2, w, w);
  });
  return (snowIconCache[id] = cv.toDataURL());
}
const snowImg = (id, cls = 'sb') => `<img class="${cls}" src="${snowIconURL(id)}" alt="">`;
// The snowballs that belong to each type, with their names, for the Snowball types tab.
const TRAIT_MEMBERS = { camo: ['camo'], armor: ['armored'], frozen: ['frozen'], crowds: ['basic', 'fast', 'packed', 'explosive', 'giant'], bosses: ['frostGiant', 'colossus', 'jackFrost'] };
const RATE_SYM = ['✗', '~', '✓'];
const RATE_WORD = ['No', 'Okay', 'Great'];
function matchupChips(k, small) {
  const info = TOWER_INFO[k]; if (!info) return '';
  return `<div class="mu${small ? ' small' : ''}">${TRAITS.map((t) => { const [r, note] = info.rate[t.id];
    return `<span class="mu-c r${r}" title="${esc(t.name)}: ${esc(note)}">${snowImg(t.id)}<span class="mu-l">${esc(t.short)}</span><b>${RATE_SYM[r]}</b></span>`; }).join('')}</div>`;
}
function guideRow(k, g, focus) {
  const d = TOWERS[k], info = TOWER_INFO[k];
  const locked = g ? !g.isUnlocked(k) : (d.unlock || 0) > Math.max(1, store.data.bestRound || 0);
  const meta = `${esc(info.role)} · $${fmt(d.cost)}${d.unlock > 1 ? ` · unlocks at round ${d.unlock}` : ''}`;
  const notes = TRAITS.map((t) => { const [r, note] = info.rate[t.id];
    return `<li class="r${r}"><span>${snowImg(t.id, 'sb sm')} ${esc(t.name)}: <b>${RATE_WORD[r]}</b></span> ${esc(note)}</li>`; }).join('');
  return `<div class="guide-row ${locked ? 'locked' : ''}${focus ? ' focus' : ''}" data-k="${k}" id="guide-${k}">
    <div class="gr-top"><span class="pc"></span><div><b class="gr-name">${esc(d.name)}</b><div class="meta">${meta}</div></div></div>
    <div class="gr-body"><div class="what">${esc(info.does)}</div>
    ${matchupChips(k)}
    <div class="gr-sw"><div><b>Strong:</b> ${esc(info.strengths.join('. '))}.</div><div><b>Weak:</b> ${esc(info.weaknesses.join('. '))}.</div></div>
    <div class="best"><b>Use it:</b> ${esc(info.best)}</div>
    <details><summary>Details for each snowball type</summary><ul class="gr-notes">${notes}</ul></details>
  </div></div>`;
}
function guideModal(focus) {
  const g = S.game;
  if (g && !S.paused) { S.paused = true; S.pausedForModal = true; }
  const filters = `<div class="g-filter" role="group" aria-label="Show the best towers against"><span>Best against:</span>${TRAITS.map((t) => `<button class="gf" data-t="${t.id}">${snowImg(t.id, 'sb sm')} ${esc(t.name)}</button>`).join('')}</div>`;
  const member = (k) => { const e = ENEMIES[k]; const sp = enemySprite(k, e, 3); const cv = document.createElement('canvas'); cv.width = cv.height = sp.cv.width; cv.getContext('2d').drawImage(sp.cv, 0, 0); return `<figure><img src="${cv.toDataURL()}" alt=""><figcaption>${esc(e.name)}</figcaption></figure>`; };
  const snow = `<div class="g-snow">${TRAITS.map((t) => `<div><b class="gs-h">${snowImg(t.id, 'sb lg')} ${esc(t.name)}</b><p>${esc(t.what)}</p><div class="gs-members">${TRAIT_MEMBERS[t.id].filter((k) => ENEMIES[k]).map(member).join('')}</div></div>`).join('')}</div>`;
  modal(`<h2>Defenders</h2>
    <div class="g-tabs"><button class="g-tab on" data-tab="towers">Figurines</button><button class="g-tab" data-tab="snow">Snowball types</button></div>
    <div class="g-pane" data-pane="towers"><p class="g-key"><span class="r2">✓ Great</span> <span class="r1">~ Okay or needs an upgrade</span> <span class="r0">✗ Can't</span></p>${filters}<div class="guide-list" id="guideList">${TOWER_ORDER.map((k) => guideRow(k, g, k === focus)).join('')}</div></div>
    <div class="g-pane" data-pane="snow" hidden><p>Different snowballs need different answers. Mix your towers so every type is covered.</p>${snow}</div>
    <div class="actions"><button class="btn btn-primary" data-close>Got it</button></div>`);
  const paint = () => document.querySelectorAll('.guide-row .pc').forEach((pc) => pc.replaceWith(portrait(pc.closest('.guide-row').dataset.k, [0, 0, 0], 56)));
  paint();
  document.querySelectorAll('.g-tab').forEach((b) => (b.onclick = () => {
    document.querySelectorAll('.g-tab').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('.g-pane').forEach((p) => (p.hidden = p.dataset.pane !== b.dataset.tab));
  }));
  document.querySelectorAll('.gf').forEach((b) => (b.onclick = () => {
    const on = !b.classList.contains('on');
    document.querySelectorAll('.gf').forEach((x) => x.classList.toggle('on', on && x === b));
    const list = $('guideList'); const t = b.dataset.t;
    const order = on ? [...TOWER_ORDER].sort((x, y) => TOWER_INFO[y].rate[t][0] - TOWER_INFO[x].rate[t][0]) : TOWER_ORDER;
    for (const k of order) {
      const row = $(`guide-${k}`); list.appendChild(row);
      row.classList.toggle('dim', on && TOWER_INFO[k].rate[t][0] === 0);
      row.querySelectorAll('.mu-c').forEach((c, i) => c.classList.toggle('hl', on && TRAITS[i].id === t));
    }
    document.querySelector('.g-filter').scrollIntoView({ block: 'start' });
  }));
  if (focus && $(`guide-${focus}`)) setTimeout(() => $(`guide-${focus}`).scrollIntoView({ block: 'center' }), 50);
}
function howToModal() {
  modal(`<div class="howto"><h2>How to play</h2>
    <p>Jack Frost's snowballs roll along the snowy path toward Santa's workshop. Don't let them in!</p>
    <h3>1 · Build</h3><p>Pick a tower from the shop, then ${S.layout === 'lay-port' || S.layout === 'lay-land' ? 'tap the map to position it and tap <b>Place</b>' : 'click the map next to the path'}. You start with <b>$650</b>, enough for a few Dart Elves.</p>
    <h3>2 · Start the round</h3><p>Press <b>Start Round</b> when you're ready. Rounds wait for you, unless you turn on <b>Auto</b>, which starts the next one after a short countdown.</p>
    <h3>3 · Earn & upgrade</h3><p>Every snowball you break pays cash, plus a bonus each round. Tap a tower to upgrade it. Each tower has <b>3 paths with 5 tiers</b>. You can buy into all three, but only <b>one path can go past tier 2</b>.</p>
    <h3>4 · Know the snowballs</h3><ul>
      <li><b>Packed / Giant:</b> break open into more snowballs.</li>
      <li><b>Ice-Armored:</b> sharp attacks barely scratch them. Use heat, blasts, magic, or armor-cracking upgrades.</li>
      <li><b>Camo:</b> only Ninja Elves and towers with camo sight can target them.</li>
      <li><b>Frozen:</b> ignore slows and take half damage from blasts.</li>
      <li><b>Frost Giants & Jack Frost:</b> bosses. Set towers to <b>Strongest</b> and hit them early.</li></ul>
    <h3>Tips</h3><ul><li>Targeting: First, Last, Strongest, or Closest.</li><li>Selling returns 70% of everything you spent on a tower.</li><li>Reach round 26 to unlock <b>Snowbox Mode</b>. Beat round 100 for endless mode.</li>
    ${S.layout === 'lay-desk' || S.layout === 'lay-tab' ? '<li>Keys: Space = start round, P = pause, F = speed, 1–9 = towers, Q/W/E = upgrade paths, Esc = cancel.</li>' : ''}</ul>
    <div class="actions"><button class="btn btn-primary" data-close>Got it</button></div></div>`);
}
function achModal() {
  const got = store.data.achievements;
  modal(`<h2>Achievements</h2>${ACHIEVEMENTS.map((a) => `<div class="ach ${got[a.id] ? 'got' : ''}"><div class="ic">${got[a.id] ? '★' : ICON.lock}</div><div><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></div></div>`).join('')}<div class="actions"><button class="btn btn-primary" data-close>Close</button></div>`);
}
function settingsModal() {
  const st = store.data.settings;
  modal(`<h2>Settings</h2>
    <div class="set-row"><span>Music</span><input type="range" id="sMusic" min="0" max="1" step="0.05" value="${st.music}"><output id="oMusic">${Math.round(st.music * 100)}</output></div>
    <div class="set-row"><span>Sound effects</span><input type="range" id="sSfx" min="0" max="1" step="0.05" value="${st.sfx}"><output id="oSfx">${Math.round(st.sfx * 100)}</output></div>
    <div class="set-row"><span>Sound</span><div class="seg"><button id="sOn" class="${st.muted ? '' : 'on'}">On</button><button id="sOff" class="${st.muted ? 'on' : ''}">Muted</button></div><span></span></div>
    <div class="set-row"><span>Effects</span><div class="seg"><button id="eHi" class="${st.effects === 'high' ? 'on' : ''}">High</button><button id="eLo" class="${st.effects === 'low' ? 'on' : ''}">Low</button></div><span></span></div>
    <div class="set-row"><span>Auto-start</span><div class="seg"><button id="aOn" class="${st.autoStart ? 'on' : ''}">On</button><button id="aOff" class="${st.autoStart ? '' : 'on'}">Off</button></div><span></span></div>
    <p class="small">Auto-start begins the next campaign round after a short countdown. It waits while you're building. Low effects turns off falling snow and glow for older phones. Progress saves in this browser, no account needed.</p>
    <div class="actions two"><button class="btn btn-primary" data-close>Done</button><button class="btn" id="sReset">Reset progress</button></div>`);
  const bind = (id, out, key) => { $(id).oninput = (e) => { store.setSetting(key, +e.target.value); $(out).textContent = Math.round(e.target.value * 100); audio.apply(); }; };
  bind('sMusic', 'oMusic', 'music'); bind('sSfx', 'oSfx', 'sfx');
  $('sOn').onclick = () => { store.setSetting('muted', false); audio.apply(); updateMuteIcon(); settingsModal(); };
  $('sOff').onclick = () => { store.setSetting('muted', true); audio.apply(); updateMuteIcon(); settingsModal(); };
  $('eHi').onclick = () => { store.setSetting('effects', 'high'); renderer.quality = 'high'; sizeCanvas(); settingsModal(); };
  $('eLo').onclick = () => { store.setSetting('effects', 'low'); renderer.quality = 'low'; sizeCanvas(); settingsModal(); };
  $('aOn').onclick = () => { setAuto(true); settingsModal(); };
  $('aOff').onclick = () => { setAuto(false); settingsModal(); };
  $('sReset').onclick = () => confirmModal('Reset all progress?', 'This erases your saved campaign, best rounds, Snowbox unlock and achievements on this device.', 'Erase everything', () => {
    const settings = store.data.settings;
    store.data = { ...new Store({ getItem: () => null, setItem() {} }).data, settings }; store.save(); if (!S.game) showMenu();
  });
}
function snowboxUnlockedModal() {
  audio.play('unlock');
  S.paused = true; S.pausedForModal = true;
  modal(`<div class="ribbon" aria-hidden="true"></div><h2>Snowbox Mode unlocked!</h2>
    <p>You survived ${RULES.snowboxUnlockRound - 1} rounds of Jack Frost's army. <b>Snowbox Mode</b> is now open from the main menu: unlimited money, every tower and upgrade, and a control panel to spawn any snowball, set how many, how tough and how fast, or replay any round.</p>
    <p class="small">Snowbox never changes your campaign or your records. Your current campaign keeps going right here.</p>
    <div class="actions"><button class="btn btn-primary" data-close>Keep defending</button></div>`);
  if (store.unlock('snowbox')) setTimeout(() => achToast('snowbox'), 400);
}
function victoryModal() {
  S.paused = true; S.pausedForModal = true;
  if (store.unlock('round100')) achToast('round100');
  modal(`<div class="ribbon" aria-hidden="true"></div><h2>Christmas is saved!</h2>
    <p>Jack Frost has been defeated and Santa's workshop is safe. The elves are throwing the biggest party the North Pole has ever seen.</p>
    <p><b>Endless mode is unlocked.</b> Snowballs keep coming, tougher and faster every round. How long can your defense last?</p>
    ${postScoreHtml(scoreFor(S.game, RULES.campaignRounds + 1))}
    <div class="actions two"><button class="btn btn-gold" id="mEndless">Keep going (endless)</button><button class="btn" id="mMenu2">Main menu</button></div>`, {
    mEndless: () => {}, mMenu2: () => showMenu(),
  }, true);
  wirePostScore(scoreFor(S.game, RULES.campaignRounds + 1), RULES.campaignRounds, S.game.mapId, { a: 'Keep going (endless)', fa: () => { S.paused = false; }, b: 'Main menu', fb: () => showMenu() });
}

// ------------------------------------------------------------------ honest scores
// Every campaign is a leaderboard "run". The game records each move; after every
// round the moves go to the leaderboard server, which replays the round with the
// same code and keeps the score itself. Only that checked score can be posted.
const RUN = { id: null, seed: null, queue: [], sending: false, checked: { round: 0, score: 0, over: false }, problem: '' };
function saveRunQueue() { try { localStorage.setItem('elf-runq', JSON.stringify({ id: RUN.id, queue: RUN.queue, checked: RUN.checked })); } catch (e) { /* storage off */ } }
function campaignSave(g) {
  return { ...g.toSave(), run: RUN.id && g.verified ? { id: RUN.id, seed: RUN.seed } : null, vlog: g.verified ? g.vlog : [] };
}
function openRun(g, save) {
  Object.assign(RUN, { id: null, seed: null, queue: [], sending: false, checked: { round: 0, score: 0, over: false }, problem: '' });
  if (save) {
    if (!save.run || !save.run.id) { RUN.problem = 'This game started before scores were checked, so it can\'t go on the leaderboard.'; return; }
    RUN.id = save.run.id; RUN.seed = save.run.seed;
    g.verified = { seed: save.run.seed }; g.vlog = Array.isArray(save.vlog) ? save.vlog : [];
    try {
      const q = JSON.parse(localStorage.getItem('elf-runq') || 'null');
      if (q && q.id === RUN.id) { RUN.queue = q.queue || []; RUN.checked = q.checked || RUN.checked; }
    } catch (e) { /* ignore */ }
    pumpRun();
    return;
  }
  g.verified = { seed: null }; // record moves right away; the seed arrives shortly
  startRun(g.mapId).then((r) => {
    if (S.game !== g) return;
    if (g.round > 0) { g.verified = null; g.vlog = []; RUN.problem = 'This game couldn\'t reach the leaderboard when it started.'; return; }
    RUN.id = r.id; RUN.seed = r.seed; g.verified.seed = r.seed;
    saveRunQueue(); store.saveCampaign(campaignSave(g));
  }).catch(() => {
    if (S.game !== g) return;
    g.verified = null; g.vlog = []; RUN.problem = 'This game couldn\'t reach the leaderboard when it started, so it won\'t be ranked.';
  });
}
function queueRound(v) {
  if (!RUN.id) return;
  RUN.queue.push({ round: v.round, actions: v.actions });
  saveRunQueue(); pumpRun();
}
let pumpRetry = 0;
async function pumpRun() {
  if (RUN.sending || !RUN.queue.length || !RUN.id || RUN.problem) return;
  RUN.sending = true;
  const item = RUN.queue[0], id = RUN.id;
  try {
    const r = await sendRound(id, item.round, item.actions);
    if (RUN.id !== id) return;
    RUN.queue.shift(); pumpRetry = 0;
    RUN.checked = { round: r.round, score: r.score, over: r.over };
    saveRunQueue();
  } catch (e) {
    if (RUN.id !== id) return;
    if (e.status && e.status !== 500 && e.status < 546) {
      RUN.problem = e.code === 'update' ? e.message : `The leaderboard couldn't check this game (${e.message}).`;
      if (e.code === 'update') toast(e.message, 6000);
    } else {
      setTimeout(pumpRun, Math.min(30000, 2000 * 2 ** pumpRetry++));
    }
  } finally { RUN.sending = false; }
  if (RUN.queue.length && !RUN.problem) pumpRun();
}
// Waits until every finished round has been checked by the server.
function whenChecked(timeoutMs = 45000) {
  return new Promise((res) => {
    const t0 = Date.now();
    const tick = () => {
      if (RUN.problem || !RUN.id) return res(false);
      if (!RUN.queue.length && !RUN.sending) return res(true);
      if (Date.now() - t0 > timeoutMs) return res(false);
      pumpRun(); setTimeout(tick, 400);
    };
    tick();
  });
}

// ------------------------------------------------------------------ leaderboard
function savedName() { try { return localStorage.getItem('elf-name') || ''; } catch (e) { return ''; } }
function postScoreHtml(score) {
  return `<div class="post-score"><div class="ps-score">Score <b id="psScore">${fmt(score)}</b> <span id="psCheck" class="ps-check">Checking…</span></div>
    <label for="psName">Put your name on the North Pole leaderboard</label>
    <div class="ps-row"><input id="psName" maxlength="16" autocomplete="nickname" placeholder="Your name" value="${esc(savedName())}"><button class="btn btn-primary" id="psPost">Post</button></div>
    <div class="ps-msg" id="psMsg" role="status"></div></div>`;
}
function wirePostScore(score, round, map, after) {
  const btn = $('psPost'), inp = $('psName'), msg = $('psMsg');
  if (!btn) return;
  let ready = false;
  btn.disabled = true;
  whenChecked().then((ok) => {
    if (!$('psPost')) return;
    if (!ok) {
      $('psCheck').textContent = '';
      msg.textContent = RUN.problem || 'The leaderboard can\'t be reached right now, so this score can\'t be posted.';
      return;
    }
    if (!RUN.checked.over && RUN.checked.round < RULES.campaignRounds) {
      $('psCheck').textContent = '';
      msg.textContent = 'The leaderboard replayed your moves and the game didn\'t end the same way, so this one can\'t be posted.';
      return;
    }
    $('psScore').textContent = fmt(RUN.checked.score);
    $('psCheck').textContent = '✓ Checked';
    $('psCheck').classList.add('ok');
    ready = true; btn.disabled = false;
  });
  const go = async () => {
    if (!ready) return;
    const name = cleanName(inp.value);
    if (!name) { msg.textContent = 'Type a name first (letters and numbers).'; inp.focus(); return; }
    if (S.mode !== 'campaign') { msg.textContent = 'Only campaign games count.'; return; }
    btn.disabled = true; inp.disabled = true; msg.textContent = 'Posting…';
    try { localStorage.setItem('elf-name', name); } catch (e) { /* storage off */ }
    try {
      const res = await postRun(RUN.id, name);
      audio.play('click');
      const better = res.best > res.score ? ` Your best of ${fmt(res.best)} still stands.` : '';
      msg.innerHTML = (res.rank <= 10 && !better ? `You're <b>#${res.rank}</b> on the leaderboard!` : `Posted!${better || ` You're #${res.rank} all time. Top 10 makes the sign.`}`);
      msg.insertAdjacentHTML('beforeend', ' <button class="linkbtn" id="psView">View leaderboard</button>');
      $('psView').onclick = () => leaderboardModal(after);
      btn.textContent = 'Posted';
    } catch (e) {
      msg.textContent = e.message; btn.disabled = false; inp.disabled = false;
    }
  };
  btn.onclick = go;
  inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); };
}
async function leaderboardModal(after) {
  const me = savedName().toLowerCase();
  modal(`<div class="sign-nails" aria-hidden="true"></div><h2>North Pole Leaderboard</h2><p class="sign-sub">The 10 best defenders of all time</p>
    <ol class="board" id="board"><li class="board-msg">Checking the sign…</li></ol>
    <p class="sign-sub small">1 point per snowball broken, 100 per round cleared.</p>
    ${after ? `<div class="actions two"><button class="btn btn-sign" id="lbA">${after.a}</button><button class="btn btn-sign alt" id="lbB">${after.b}</button></div>`
      : '<div class="actions"><button class="btn btn-sign" data-close>Close</button></div>'}`, after ? { lbA: after.fa, lbB: after.fb } : {}, !!after, 'wood');
  try {
    const rows = await topScores();
    const el = $('board'); if (!el) return;
    if (!rows || !rows.length) { el.innerHTML = '<li class="board-msg">No scores yet. Be the first name on the sign!</li>'; return; }
    el.innerHTML = rows.map((r, i) => `<li class="${r.name.toLowerCase() === me ? 'me' : ''}"><span class="rk">${i + 1}</span><span class="nm">${esc(r.name)}</span><span class="rd">R${r.round}${r.map === 'lake' ? ' ❄' : r.map === 'candy' ? ' 🍭' : r.map === 'ranch' ? ' 🦌' : ''}</span><span class="sc">${fmt(r.score)}</span></li>`).join('');
  } catch (e) {
    const el = $('board'); if (el) el.innerHTML = `<li class="board-msg">${esc(e.message || 'Could not reach the leaderboard.')}</li>`;
  }
}

// ------------------------------------------------------------------ maps
function mapPreview(m) {
  const cv = document.createElement('canvas'); const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = 320 * dpr; cv.height = 180 * dpr; cv.className = 'map-prev';
  const c = cv.getContext('2d'); c.scale(dpr * 0.2, dpr * 0.2);
  c.fillStyle = m.theme === 'ice' ? '#dcecf8' : m.theme === 'candy' ? '#fbd9e7' : m.theme === 'ranch' ? '#f1e7dc' : '#eef4fa'; c.fillRect(0, 0, 1600, 900);
  for (const d of m.decor) {
    if (d.t === 'pond') { c.fillStyle = '#8fcff2'; c.beginPath(); c.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2); c.fill(); }
    else if (d.t === 'pine' || d.t === 'xmasTree') { c.fillStyle = '#2a8a49'; c.beginPath(); c.arc(d.x, d.y, 22 * (d.s || 1.4), 0, Math.PI * 2); c.fill(); }
    else if (d.t === 'house') { c.fillStyle = '#b5162d'; c.fillRect(d.x - 40, d.y - 30, 80, 60); }
    else if (d.t === 'stable') { c.fillStyle = '#a12a19'; c.fillRect(d.x - 80 * (d.s || 1), d.y - 50 * (d.s || 1), 160 * (d.s || 1), 90 * (d.s || 1)); }
    else if (d.t === 'pen') { c.strokeStyle = '#9b6b42'; c.lineWidth = 8; c.beginPath(); d.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke(); }
    else if (d.t === 'hay') { c.fillStyle = '#d9b25a'; c.beginPath(); c.arc(d.x, d.y, 18, 0, Math.PI * 2); c.fill(); }
    else if (d.t === 'choco') { c.fillStyle = '#6e3518'; c.beginPath(); c.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2); c.fill(); }
    else if (d.t === 'lollitree' || d.t === 'gumdrop' || d.t === 'cupcake') { c.fillStyle = ['#ff4f7b', '#38c172', '#4aa3ff', '#ffcf33'][(d.v || 0) % 4]; c.beginPath(); c.arc(d.x, d.y - (d.t === 'lollitree' ? 40 : 0), d.t === 'lollitree' ? 26 : 18, 0, Math.PI * 2); c.fill(); }
  }
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); m.path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = m.theme === 'candy' ? '#6b3419' : m.theme === 'ranch' ? '#a58767' : '#7f8a96'; c.lineWidth = 80; c.stroke(); c.strokeStyle = m.theme === 'ice' ? '#bfe3f6' : m.theme === 'ranch' ? '#ebe0d3' : '#ffffff'; c.lineWidth = 56; c.stroke();
  if (m.theme === 'candy') { c.lineCap = 'butt'; c.setLineDash([30, 34]); c.strokeStyle = '#e8304f'; c.lineWidth = 48; c.stroke(); c.setLineDash([]); }
  const w = m.workshop; c.fillStyle = '#c23a2c'; c.fillRect(w.x - w.w / 2, w.y - w.h / 2, w.w, w.h);
  return cv;
}
function mapPicker(mode) {
  const cards = MAP_ORDER.map((id) => {
    const m = MAPS[id], open = store.mapUnlocked(id), best = (store.data.bestByMap || {})[id] || 0;
    return `<button class="map-card ${open ? '' : 'locked'}" data-map="${id}" ${open ? '' : 'aria-disabled="true"'}>
      <span class="pv"></span><b>${esc(m.name)}</b><span>${esc(m.blurb)}</span>
      <em>${open ? (best ? `Best: round ${best}` : 'New') : `Locked: reach round ${m.unlockRound}`}</em></button>`;
  }).join('');
  modal(`<h2>Choose a map</h2><p>${mode === 'snowbox' ? 'Pick a map to experiment on.' : 'Where will you defend the North Pole?'}</p><div class="maps">${cards}</div><div class="actions"><button class="btn" data-close>Cancel</button></div>`);
  document.querySelectorAll('.map-card').forEach((b) => {
    b.querySelector('.pv').replaceWith(mapPreview(MAPS[b.dataset.map]));
    b.onclick = () => {
      if (b.classList.contains('locked')) { audio.play('deny'); toast(`Reach round ${MAPS[b.dataset.map].unlockRound} to unlock ${MAPS[b.dataset.map].name}.`); return; }
      audio.play('click'); closeModal(true);
      if (mode === 'campaign') store.clearCampaign();
      startGame(mode, null, b.dataset.map);
    };
  });
}
function newMapModal(id) {
  const m = MAPS[id];
  audio.play('unlock');
  S.paused = true; S.pausedForModal = true;
  modal(`<div class="ribbon" aria-hidden="true"></div><h2>New map unlocked!</h2>
    <p><b>${esc(m.name)}</b> is open. ${esc(m.blurb)} Pick it from New Campaign or Snowbox on the main menu.</p>
    <div class="maps one"><span class="pv"></span></div>
    <p class="small">Your current campaign keeps going right here.</p>
    <div class="actions"><button class="btn btn-primary" data-close>Keep defending</button></div>`);
  document.querySelector('.maps.one .pv').replaceWith(mapPreview(m));
  const ach = MAP_ACH[id];
  if (ach && store.unlock(ach)) setTimeout(() => achToast(ach), 400);
}

// ------------------------------------------------------------------ snowbox panel
const PRESETS = {
  easy: { label: 'Easy', waves: [['basic', 30, 0.4, 1, 1], ['packed', 10, 0.6, 1, 1]] },
  medium: { label: 'Medium', waves: [['armored', 15, 0.5, 1, 1], ['camo', 15, 0.5, 1, 1], ['explosive', 10, 0.6, 1, 1]] },
  hard: { label: 'Hard', waves: [['frozen', 20, 0.4, 1, 1], ['reinforced', 8, 0.8, 1, 1], ['elite', 5, 1.2, 1, 1]] },
  nightmare: { label: 'Nightmare', waves: [['elite', 30, 0.3, 3, 1.2], ['colossus', 2, 4, 2, 1]] },
  boss: { label: 'Boss Battle', waves: [['frostGiant', 3, 3, 1, 1], ['colossus', 1, 1, 1, 1], ['jackFrost', 1, 1, 1, 1]] },
  custom: { label: 'Custom', waves: null },
};
function openSnowPanel() {
  const p = $('snowPanel'); const sn = S.snow;
  p.hidden = false;
  const chips = Object.keys(ENEMIES).map((k) => `<button class="chip ${sn.type === k ? 'on' : ''}" data-e="${k}"><span class="ec"></span>${esc(ENEMIES[k].name.replace("Jack Frost's ", ''))}</button>`).join('');
  p.innerHTML = `<h3>Snowbox controls <button class="btn btn-small" id="sbClose" aria-label="Close">✕</button></h3>
    <div class="presets">${Object.entries(PRESETS).map(([k, v]) => `<button data-p="${k}" class="${sn.preset === k ? 'on' : ''}">${v.label}</button>`).join('')}</div>
    <div class="chips">${chips}</div>
    <div class="sliders">
      <label>How many <input type="range" id="sbCount" min="1" max="200" value="${sn.count}"><output id="oCount">${sn.count}</output></label>
      <label>Health × <input type="range" id="sbHp" min="0.25" max="20" step="0.25" value="${sn.hp}"><output id="oHp">${sn.hp}</output></label>
      <label>Speed × <input type="range" id="sbSpeed" min="0.25" max="4" step="0.25" value="${sn.speed}"><output id="oSpeed">${sn.speed}</output></label>
      <label>Spacing (s) <input type="range" id="sbGap" min="0.05" max="2" step="0.05" value="${sn.gap}"><output id="oGap">${sn.gap}</output></label>
    </div>
    <button class="btn btn-primary btn-big" id="sbSpawn">SPAWN</button>
    <div class="roundpick">Play round <input type="number" id="sbRound" min="1" max="999" value="${Math.max(1, S.game.round + 1)}"><button class="btn" id="sbPlayRound">Start ▶</button></div>
    <div class="row2"><button class="btn" id="sbClear">Clear snowballs</button><button class="btn" id="sbReset">Remove towers</button></div>
    <p class="small">Pick a preset or a snowball, set the sliders, then SPAWN. Use pause and the speed button up top. Money and lives are unlimited.</p>`;
  p.querySelectorAll('.chip').forEach((b) => {
    const k = b.dataset.e, sp = enemySprite(k, ENEMIES[k], 1);
    const c = document.createElement('canvas'); c.width = c.height = 60; const x = c.getContext('2d');
    const sc = 54 / sp.size; x.translate(30, 30); x.scale(sc, sc); x.drawImage(sp.cv, -sp.size / 2, -sp.size / 2);
    b.querySelector('.ec').replaceWith(c);
    b.onclick = () => { sn.type = k; sn.preset = 'custom'; openSnowPanel(); };
  });
  p.querySelectorAll('.presets button').forEach((b) => b.onclick = () => { sn.preset = b.dataset.p; openSnowPanel(); if (PRESETS[sn.preset].waves) spawnPreset(sn.preset); });
  const bind = (id, out, key) => { $(id).oninput = (e) => { sn[key] = +e.target.value; $(out).textContent = sn[key]; if (sn.preset !== 'custom') { sn.preset = 'custom'; p.querySelectorAll('.presets button').forEach((b) => b.classList.toggle('on', b.dataset.p === 'custom')); } }; };
  bind('sbCount', 'oCount', 'count'); bind('sbHp', 'oHp', 'hp'); bind('sbSpeed', 'oSpeed', 'speed'); bind('sbGap', 'oGap', 'gap');
  $('sbClose').onclick = () => { p.hidden = true; };
  $('sbSpawn').onclick = () => {
    audio.unlock();
    if (sn.preset !== 'custom' && PRESETS[sn.preset].waves) return spawnPreset(sn.preset);
    S.game.spawnCustom(sn.type, sn.count, sn.gap, sn.hp, sn.speed);
    audio.play('roundStart'); toast(`Spawned ${sn.count} × ${ENEMIES[sn.type].name}`);
    if (S.paused) togglePause();
  };
  $('sbPlayRound').onclick = () => {
    const r = Math.max(1, Math.min(999, Math.floor(+$('sbRound').value || 1)));
    S.game.round = r - 1; S.game.startRound(); audio.play('roundStart'); toast(`Playing round ${r}`);
    if (S.paused) togglePause();
  };
  $('sbClear').onclick = () => { S.game.enemies.length = 0; S.game.spawnQueue.length = 0; S.game.projectiles.length = 0; toast('Cleared the path.'); };
  $('sbReset').onclick = () => { S.game.towers.length = 0; S.game.traps.length = 0; S.game.towersDirty = true; deselect(); toast('All towers removed.'); };
}
function spawnPreset(k) {
  for (const [type, n, gap, hp, sp] of PRESETS[k].waves) S.game.spawnCustom(type, n, gap, hp, sp);
  audio.play(k === 'boss' ? 'boss' : 'roundStart'); toast(`${PRESETS[k].label} wave incoming!`);
  if (S.paused) togglePause();
}

// ------------------------------------------------------------------ loop
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (S.game && !S.paused) { S.paused = true; S.autoPaused = true; }
    audio.suspend();
  } else {
    audio.resume();
    S.last = performance.now();
    if (S.game && S.autoPaused) { $('btnPause').textContent = '▶'; $('btnPause').classList.add('on'); banner('Paused', 'Welcome back! Press ▶ to keep defending.', 0); S.autoPaused = false; }
  }
});

function frame(ts) {
  requestAnimationFrame(frame);
  if (!S.game || $('game').hidden) { S.last = ts; return; }
  const dt = Math.min(0.1, Math.max(0, (ts - (S.last || ts)) / 1000));
  S.last = ts;
  const g = S.game;
  if (!S.paused && !S.modalOpen && g.phase !== 'over') {
    S.acc += dt * S.speed;
    let n = 0;
    while (S.acc >= STEP && n < 12) { g.step(STEP); S.acc -= STEP; n++; }
    if (n >= 12) S.acc = 0;
  }
  if (!S.paused && !S.modalOpen) tickAuto(dt);
  if (S.selected && !g.towers.includes(S.selected)) deselect();
  if (g.towersDirty) g.recalcTowers();
  renderer.draw(g, { selected: S.selected, ghost: S.ghost }, S.paused || S.modalOpen ? 0 : dt);
  updateHud();
}
requestAnimationFrame(frame);

// Debug/test hook for automated browser checks.
window.__elf = { S, store, startGame, renderer, RUN };

await Promise.all([loadArt(), loadScenery()]);
renderer.bg = null;
showMenu();
layout();
