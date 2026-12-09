// ELF DEFENSE — central balancing config.
// Every price, stat, enemy and economy number in the game lives in this file.
// Upgrade effects ("fx"): a = add, m = multiply, s = set. Keys may be dotted
// (e.g. 'present.amt') to reach into nested stat objects.

export const WORLD = { W: 1600, H: 900 };

export const ECONOMY = {
  startMoney: 650,
  startLives: 150,
  sellRate: 0.70,
  // End-of-round bonus = base + round number. Generous early, leaner later.
  roundBonus(round) { return 100 + round; },
  // Kill-reward multiplier by round (keeps late-game cash from exploding).
  killMult(round) {
    if (round <= 50) return 1;
    if (round <= 60) return 0.5;
    if (round <= 85) return 0.2;
    if (round <= 100) return 0.1;
    return 0.05;
  },
  // Pixels per second for a speed-1.0 enemy.
  speedUnit: 150,
  // Sharp attacks deal this fraction of damage to Ice-Armored snowballs.
  armorResist: 0.5,
};

// ---------------------------------------------------------------- ENEMIES
// hp = damage needed to destroy this layer. children spawn when destroyed.
// reward = cash for destroying this layer.
export const ENEMIES = {
  basic:      { name: 'Snowball',            hp: 1,   speed: 1.0,  reward: 1,  r: 11, color: '#ffffff', children: [] },
  fast:       { name: 'Fast Snowball',       hp: 1,   speed: 2.1,  reward: 1,  r: 9,  color: '#e9f6ff', children: [] },
  packed:     { name: 'Packed Snowball',     hp: 2,   speed: 1.15, reward: 2,  r: 13, color: '#dfe8f2', children: [['basic', 2]] },
  armored:    { name: 'Ice-Armored Snowball', hp: 4,  speed: 1.0,  reward: 4,  r: 14, color: '#8fd3ff', armored: true, children: [['packed', 1]] },
  camo:       { name: 'Camo Snowball',       hp: 2,   speed: 1.3,  reward: 2,  r: 12, color: '#cfd8cf', camo: true, children: [['fast', 2]] },
  explosive:  { name: 'Explosive Snowball',  hp: 4,   speed: 1.35, reward: 3,  r: 13, color: '#ffd9c9', children: [['fast', 4]] },
  frozen:     { name: 'Frozen Snowball',     hp: 8,   speed: 0.9,  reward: 5,  r: 15, color: '#5fb6f0', frozen: true, children: [['armored', 2]] },
  giant:      { name: 'Giant Snowball',      hp: 20,  speed: 0.6,  reward: 8,  r: 22, color: '#f4f8ff', children: [['packed', 4]] },
  reinforced: { name: 'Reinforced Snowball', hp: 24,  speed: 0.9,  reward: 10, r: 18, color: '#b9c7d6', layered: true, children: [['frozen', 1], ['armored', 1]] },
  elite:      { name: "Jack Frost's Elite",  hp: 80,  speed: 1.5,  reward: 14, r: 20, color: '#7b5cff', children: [['reinforced', 2]] },
  frostGiant: { name: 'Frost Giant',         hp: 200, speed: 0.45, reward: 40, r: 34, color: '#7fc8f8', boss: true, children: [['giant', 3], ['reinforced', 1]] },
  colossus:   { name: 'Frost Colossus',      hp: 2200, speed: 0.32, reward: 100, r: 46, color: '#3d8fd6', boss: true, children: [['frostGiant', 3], ['elite', 2]] },
  jackFrost:  { name: 'JACK FROST',          hp: 65000, speed: 0.2, reward: 2000, r: 52, color: '#bfe9ff', boss: true, jack: true, children: [] },
};

// Jack Frost's abilities.
export const JACK = {
  freezeEvery: 7, freezeRange: 260, freezeTime: 2.2,   // freezes towers near him
  summonEvery: 10, summonType: 'reinforced', summonCount: 3, // calls in reinforcements
  enrageAt: 0.33, enrageSpeed: 1.6,                     // speeds up when hurt
};

// ---------------------------------------------------------------- TOWERS
const U = (name, cost, desc, fx) => ({ name, cost, desc, fx });

export const TOWERS = {
  dart: {
    name: 'Dart Elf', cost: 200, unlock: 1, elf: true, r: 20,
    blurb: 'Cheap, quick-throwing elf. Great early defense.',
    base: { kind: 'proj', proj: 'dart', range: 150, cd: 0.95, dmg: 1, pierce: 2, count: 1, spread: 0.16, speed: 720, dtype: 'sharp' },
    paths: [
      { name: 'Master Marksman', ups: [
        U('Sharper Darts', 140, 'Darts deal +1 damage.', { a: { dmg: 1 } }),
        U('Double Darts', 220, 'Throws two darts at once.', { s: { count: 2 } }),
        U('Piercing Darts', 380, 'Darts punch through 5 more snowballs.', { a: { pierce: 5 } }),
        U('Elven Sharpshooter', 1800, 'Big damage boost and faster throws.', { a: { dmg: 3, pierce: 4 }, m: { cd: 0.85 } }),
        U('North Pole Deadeye', 14000, 'Huge piercing darts that crack ice armor and wreck bosses.', { a: { dmg: 10, pierce: 20 }, m: { speed: 1.6 }, s: { armorPierce: true, bossMul: 2, proj: 'bigdart' } }),
      ]},
      { name: 'Rapid Fire', ups: [
        U('Quick Hands', 100, 'Throws 15% faster.', { m: { cd: 0.85 } }),
        U('Faster Throwing', 180, 'Throws 20% faster again.', { m: { cd: 0.8 } }),
        U('Triple Toss', 600, 'Throws three darts at once.', { s: { count: 3, spread: 0.22 } }),
        U('Frenzy Elf', 2200, 'Attacks more than twice as fast.', { a: { dmg: 1 }, m: { cd: 0.45 } }),
        U('Christmas Storm', 16000, 'A nonstop barrage of darts.', { a: { count: 2, pierce: 3, dmg: 2 }, m: { cd: 0.3 } }),
      ]},
      { name: 'Range & Utility', ups: [
        U('Better Eyesight', 90, '+40 range.', { a: { range: 40 } }),
        U('Snow Goggles', 180, 'Can see and target camo snowballs.', { s: { camo: true } }),
        U('Frozen Precision', 450, 'Darts crack ice armor and deal +2 to armored snowballs.', { s: { armorPierce: true, armorBonus: 2 } }),
        U('Eagle-Eyed Elf', 1400, 'More range, homing darts, more damage.', { a: { range: 60, pierce: 2, dmg: 1 }, s: { homing: true } }),
        U('Arctic Commander', 9000, 'Elves nearby get +range, faster attacks and camo sight.', { a: { dmg: 3 }, m: { cd: 0.6 }, s: { buff: { r: 230, cdMul: 0.85, rangeAdd: 25, camo: true, elvesOnly: true } } }),
      ]},
    ],
  },

  melter: {
    name: 'Snow Melter', cost: 360, unlock: 1, elf: true, r: 22,
    blurb: 'Six-sided machine firing hot nails in every direction.',
    base: { kind: 'radial', proj: 'nail', range: 110, cd: 1.25, dmg: 1, pierce: 1, count: 6, speed: 520, dtype: 'heat' },
    paths: [
      { name: 'Inferno', ups: [
        U('Hotter Nails', 180, 'Nails deal +1 damage.', { a: { dmg: 1 } }),
        U('Superheated Nails', 320, 'Nails leave a burn: 1 damage per second for 2s.', { s: { burn: { dps: 1, dur: 2 } } }),
        U('Melting Blasts', 750, 'Nails burst into small heat blasts on impact.', { a: { pierce: 1 }, s: { blastOnHit: { r: 34, dmg: 1 } } }),
        U('Inferno Machine', 3500, 'Replaces nails with a ring of fire that hits everything in range.', { a: { dmg: 3 }, s: { ring: true, burn: { dps: 3, dur: 2 } } }),
        U('Arctic Annihilator', 22000, 'A blazing super-ring that melts even bosses.', { a: { dmg: 15 }, m: { cd: 0.5 }, s: { burn: { dps: 15, dur: 3 }, bossMul: 2 } }),
      ]},
      { name: 'Six-Sided Frenzy', ups: [
        U('Faster Rotation', 150, 'Fires 15% faster.', { m: { cd: 0.85 } }),
        U('Reinforced Rotors', 260, 'Faster, and nails pierce +1.', { a: { pierce: 1 }, m: { cd: 0.85 } }),
        U('Double Nail Launch', 650, 'Fires 12 nails per spin.', { s: { count: 12 } }),
        U('Rapid-Fire Hexagon', 2600, 'Spins more than twice as fast with 16 nails.', { s: { count: 16 }, m: { cd: 0.45 } }),
        U('Ultimate Six-Sided Destruction', 15000, '24 nails per spin, blistering speed.', { s: { count: 24 }, a: { dmg: 3, pierce: 3 }, m: { cd: 0.45 } }),
      ]},
      { name: 'Defensive Support', ups: [
        U('Extended Range', 100, '+25 range.', { a: { range: 25 } }),
        U('Heat Expansion', 220, '+20 range, nails pierce +1.', { a: { range: 20, pierce: 1 } }),
        U('Melting Aura', 800, 'Heat aura burns snowballs in range and melts their ice armor.', { s: { aura: { dps: 2, melt: true } } }),
        U('Thermal Field', 2800, 'Stronger aura and +20 range.', { a: { range: 20 }, s: { aura: { dps: 8, melt: true } } }),
        U('North Pole Furnace', 18000, 'A roaring furnace: massive aura and faster nearby towers.', { a: { range: 40 }, s: { aura: { dps: 40, melt: true }, buff: { r: 200, cdMul: 0.9 } } }),
      ]},
    ],
  },

  sniper: {
    name: 'Sniper Elf', cost: 350, unlock: 1, elf: true, r: 20,
    blurb: 'Hits any snowball on the map. Slow but deadly.',
    base: { kind: 'hitscan', proj: 'shot', range: 4000, cd: 1.6, dmg: 2, pierce: 1, count: 1, shots: 1, dtype: 'sharp', target: 'strong' },
    paths: [
      { name: 'Deadly Accuracy', ups: [
        U('Better Scope', 300, '+2 damage per shot.', { a: { dmg: 2 } }),
        U('Precision Training', 450, '+3 damage per shot.', { a: { dmg: 3 } }),
        U('Critical Shots', 2600, '25% chance to deal 4x damage.', { a: { dmg: 3 }, s: { crit: { ch: 0.25, mult: 4 } } }),
        U('Master Sniper', 5500, 'Huge damage, extra vs bosses.', { a: { dmg: 15 }, s: { bossMul: 1.5 } }),
        U('One-Shot Wonder', 30000, 'Devastating shots built to drop bosses.', { a: { dmg: 80 }, s: { bossMul: 3 } }),
      ]},
      { name: 'Rapid Sniper', ups: [
        U('Faster Reload', 250, 'Reloads 30% faster.', { m: { cd: 0.7 } }),
        U('Improved Mechanism', 400, 'Reloads 25% faster again.', { m: { cd: 0.75 } }),
        U('Double Tap', 2800, 'Fires two shots each time.', { s: { shots: 2 }, m: { cd: 0.8 } }),
        U('Rapid Precision', 4500, 'Fires more than twice as fast.', { m: { cd: 0.4 } }),
        U('Arctic Marksman', 13000, 'Three shots per trigger pull, even faster.', { s: { shots: 3 }, a: { dmg: 4 }, m: { cd: 0.45 } }),
      ]},
      { name: 'Special Ammunition', ups: [
        U('Ice-Piercing Rounds', 300, 'Shots crack ice armor.', { s: { armorPierce: true } }),
        U('Explosive Rounds', 500, 'Shots explode, hitting nearby snowballs too.', { s: { blastOnHit: { r: 40, dmg: 1, cap: 8 } } }),
        U('Armor-Piercing Rounds', 2000, 'Thermal scope sees camo. +4 damage, +6 vs armored.', { a: { dmg: 4 }, s: { camo: true, armorBonus: 6 } }),
        U('Frostbreaker', 5000, 'Shots stun regular snowballs and blast harder.', { s: { stun: 0.6, blastOnHit: { r: 50, dmg: 4, cap: 14 } } }),
        U('Ultimate Snowball Executioner', 26000, 'Destroys any regular snowball layer in one shot. +40 damage.', { a: { dmg: 40 }, s: { execute: true, bossMul: 2 } }),
      ]},
    ],
  },

  ninja: {
    name: 'Ninja Elf', cost: 500, unlock: 3, elf: true, r: 20,
    blurb: 'Throws cookie shurikens. Sees camo.',
    base: { kind: 'proj', proj: 'cookie', range: 165, cd: 0.62, dmg: 1, pierce: 2, count: 1, spread: 0.2, speed: 900, dtype: 'sharp', camo: true, homing: true },
    paths: [
      { name: 'Cookie Master', ups: [
        U('Sharper Cookie Edges', 300, 'Cookies pierce 4 more snowballs.', { a: { pierce: 4 } }),
        U('Double Cookies', 350, 'Throws two cookies.', { s: { count: 2 } }),
        U('Bouncing Cookies', 850, 'Cookies bounce to 4 more snowballs.', { s: { bounce: 4 } }),
        U('Explosive Gingerbread', 2750, 'Cookies explode on every hit.', { a: { dmg: 1 }, s: { blastOnHit: { r: 40, dmg: 2, cap: 10 } } }),
        U('Ultimate Cookie Storm', 24000, 'Six bouncing, exploding cookies at a time.', { s: { count: 6 }, a: { dmg: 4, bounce: 6 }, m: { cd: 0.6 } }),
      ]},
      { name: 'Shadow Ninja', ups: [
        U('Faster Movement', 250, 'Attacks 15% faster.', { m: { cd: 0.85 } }),
        U('Shadow Training', 350, '+30 range, faster, +1 pierce.', { a: { range: 30, pierce: 1 }, m: { cd: 0.9 } }),
        U('Multiple Shurikens', 850, 'Throws four cookies.', { s: { count: 4, spread: 0.25 } }),
        U('Master of Shadows', 3000, 'Twice as fast, +2 damage, cracks armor.', { a: { dmg: 2 }, m: { cd: 0.5 }, s: { armorPierce: true } }),
        U('Ghost of Christmas', 26000, 'Phantom cookies sometimes knock snowballs back.', { a: { dmg: 6 }, s: { count: 6, knock: 35 }, m: { cd: 0.4 } }),
      ]},
      { name: 'Special Abilities', ups: [
        U('Camouflage Detection', 150, 'Reveals camo snowballs to all towers in range.', { s: { buff: { r: 165, camo: true } } }),
        U('Frost Bomb', 450, 'Every 4s throws a frost bomb that hits and slows a group.', { s: { frostBomb: { cd: 4, r: 60, dmg: 3, slow: 0.5, dur: 1.5 } } }),
        U('Cookie Trap', 2200, 'Lays traps on the path that swallow snowballs.', { s: { trap: { cd: 5, cap: 40 } } }),
        U('Frozen Shadow', 4500, 'Frost bombs freeze snowballs solid for 1.2s.', { s: { frostBomb: { cd: 3, r: 70, dmg: 10, slow: 0.5, dur: 1.5, stun: 1.2 } } }),
        U('Grandmaster Ninja', 30000, 'Faster, stronger, and frost bombs stun bosses.', { a: { dmg: 5, count: 2 }, m: { cd: 0.5 }, s: { frostBomb: { cd: 2.5, r: 90, dmg: 40, slow: 0.5, dur: 2, stun: 1.5, bossStun: 0.8 } } }),
      ]},
    ],
  },

  gingerbread: {
    name: 'Gingerbread Defender', cost: 400, unlock: 4, r: 21,
    blurb: 'Gingerbread men that slow snowballs down.',
    base: { kind: 'proj', proj: 'ginger', range: 150, cd: 1.1, dmg: 1, pierce: 3, count: 1, spread: 0.2, speed: 600, dtype: 'sharp', slow: { f: 0.6, dur: 2 } },
    paths: [
      { name: 'Gingerbread Army', ups: [
        U('More Men', 200, 'Throws two gingerbread men.', { s: { count: 2 } }),
        U('Frosting Coating', 300, 'Stronger, longer slow.', { s: { slow: { f: 0.5, dur: 3 } } }),
        U('Gingerbread Brigade', 1400, 'Sends marching gingerbread soldiers up the path.', { s: { soldiers: { every: 3, hp: 10, dmg: 1 } } }),
        U('Gingerbread Battalion', 4000, 'Tougher soldiers, sent more often.', { a: { dmg: 1 }, s: { soldiers: { every: 2, hp: 40, dmg: 2 } } }),
        U('Gingerbread Empire', 26000, 'A giant cookie army marches out.', { a: { dmg: 4 }, s: { soldiers: { every: 1, hp: 250, dmg: 6, big: true } } }),
      ]},
      { name: 'Sticky Icing', ups: [
        U('Thicker Icing', 150, 'Slows last 2s longer.', { a: { 'slow.dur': 2 } }),
        U('Faster Baking', 250, 'Throws 25% faster.', { m: { cd: 0.75 } }),
        U('Corrosive Icing', 900, 'Slowed snowballs take 1 damage per second.', { s: { burn: { dps: 1, dur: 3 } } }),
        U('Icing Splash', 2400, 'Icing splashes onto every snowball nearby.', { s: { splash: 50 }, a: { pierce: 4 } }),
        U('Royal Icing Lockdown', 18000, 'Near-freeze slow that even sticks to bosses.', { s: { slow: { f: 0.3, dur: 4 }, slowBoss: true, burn: { dps: 10, dur: 3 } } }),
      ]},
      { name: 'Cookie Cannoneer', ups: [
        U('Longer Throw', 150, '+30 range.', { a: { range: 30 } }),
        U('Crunchy Cookies', 250, '+1 damage, +2 pierce.', { a: { dmg: 1, pierce: 2 } }),
        U('Hard Tack', 800, 'Rock-hard cookies crack ice armor. +2 damage.', { a: { dmg: 2 }, s: { armorPierce: true } }),
        U('Cookie Cannon', 3200, 'Fires exploding cookie shells.', { a: { dmg: 3 }, s: { blastOnHit: { r: 45, dmg: 3, cap: 14 } } }),
        U('Ginger Giant', 20000, 'Massive cookies that flatten bosses.', { a: { dmg: 20 }, m: { cd: 0.6 }, s: { bossMul: 3 } }),
      ]},
    ],
  },

  present: {
    name: 'Present Launcher', cost: 525, unlock: 6, r: 22,
    blurb: 'Lobs wrapped presents that explode on groups.',
    base: { kind: 'lob', proj: 'present', range: 170, cd: 1.5, dmg: 1, pierce: 1, count: 1, speed: 460, dtype: 'blast', blastR: 45, blastCap: 14 },
    paths: [
      { name: 'Bigger Bows', ups: [
        U('Bigger Bows', 350, 'Larger explosions that hit more snowballs.', { a: { blastR: 15, blastCap: 8 } }),
        U('Firecracker Fillings', 650, '+1 damage, bigger blast.', { a: { dmg: 1, blastR: 10 } }),
        U('Gift Bomb Cluster', 1200, 'Each present scatters six mini-gifts.', { s: { cluster: { n: 6, r: 32, dmg: 1 } } }),
        U('Mega Present', 3600, 'Huge damage, 3x vs bosses.', { a: { dmg: 5, blastR: 20 }, s: { bossMul: 3 } }),
        U('Sleigh Full of Surprises', 32000, 'Enormous gift bombs with ten mini-gifts.', { a: { dmg: 30, blastR: 30 }, s: { cluster: { n: 10, r: 40, dmg: 3 }, bossMul: 4 } }),
      ]},
      { name: 'Rapid Wrapping', ups: [
        U('Faster Unwrapping', 250, 'Fires 20% faster.', { m: { cd: 0.8 } }),
        U('Missile Mistletoe', 400, '+30 range, faster presents.', { a: { range: 30 }, m: { speed: 1.5 } }),
        U('Stun Stockings', 1100, 'Blasts stun regular snowballs briefly.', { s: { stun: 0.8 } }),
        U('Tinsel Fragmentation', 3000, 'Blasts throw out 8 sharp tinsel shards.', { s: { frags: { n: 8, dmg: 1, pierce: 2 } }, m: { cd: 0.8 } }),
        U('Ribbon Rocket Battery', 25000, 'Three rockets at a time, twice as often.', { s: { count: 3 }, a: { dmg: 6 }, m: { cd: 0.5 } }),
      ]},
      { name: 'Heavy Ordnance', ups: [
        U('Extra Range', 200, '+25 range.', { a: { range: 25 } }),
        U('Sticky Tape', 400, 'Blasts slow snowballs.', { s: { slow: { f: 0.6, dur: 1.5 } } }),
        U('Bow-Tie Blast', 1500, 'Full blast damage to frozen snowballs, +2 damage.', { a: { dmg: 2 }, s: { blastFull: true } }),
        U('Coal Crusher', 4200, 'Lumps of coal: +8 damage, 4x vs bosses.', { a: { dmg: 8 }, s: { bossMul: 4, proj: 'coal' } }),
        U('Naughty List Nuke', 28000, 'A gigantic boss-busting blast.', { a: { dmg: 60, blastR: 40 }, m: { cd: 0.8 }, s: { bossMul: 6 } }),
      ]},
    ],
  },

  candy: {
    name: 'Candy Cane Cannon', cost: 450, unlock: 8, r: 21,
    blurb: 'Fast candy canes that pierce whole lines of snowballs.',
    base: { kind: 'proj', proj: 'cane', range: 190, cd: 1.3, dmg: 2, pierce: 8, count: 1, spread: 0.1, speed: 950, dtype: 'sharp' },
    paths: [
      { name: 'Peppermint Piercing', ups: [
        U('Sharper Hooks', 250, '+6 pierce.', { a: { pierce: 6 } }),
        U('Striped Steel', 450, '+1 damage and cracks ice armor.', { a: { dmg: 1 }, s: { armorPierce: true } }),
        U('Rail Cane', 1600, '+30 pierce, +1 damage, faster canes.', { a: { pierce: 30, range: 20, dmg: 1 }, m: { speed: 1.5 } }),
        U('Peppermint Lance', 4800, '+6 damage, +40 pierce.', { a: { dmg: 6, pierce: 40 } }),
        U('The Great Candy Spear', 28000, 'An unstoppable candy spear.', { a: { dmg: 30, pierce: 200 }, s: { bossMul: 2, proj: 'spear' } }),
      ]},
      { name: 'Rapid Canes', ups: [
        U('Quick Reload', 200, 'Fires 20% faster.', { m: { cd: 0.8 } }),
        U('Twin Barrels', 500, 'Fires two canes.', { s: { count: 2 } }),
        U('Candy Gatling', 2000, 'Fires 2.5x as fast.', { m: { cd: 0.4 } }),
        U('Sugar Rush', 5200, 'Three canes, even faster.', { s: { count: 3 }, m: { cd: 0.6 } }),
        U('Candy Cane Cyclone', 26000, 'Six canes per volley.', { s: { count: 6 }, a: { dmg: 3 }, m: { cd: 0.5 } }),
      ]},
      { name: 'Sweet Shrapnel', ups: [
        U('Longer Barrel', 180, '+40 range.', { a: { range: 40 } }),
        U('Hooked Canes', 450, 'Canes yank snowballs backward a bit.', { s: { knock: 14 } }),
        U('Shattering Canes', 1400, 'Canes shatter into 4 shards at the end.', { s: { frags: { n: 4, dmg: 1, pierce: 3 } } }),
        U('Peppermint Blast', 4000, 'Canes explode on impact. Sees camo.', { s: { camo: true, blastOnHit: { r: 40, dmg: 3, cap: 10 } } }),
        U('Candy Apocalypse', 24000, '12 shards and huge peppermint blasts.', { a: { dmg: 5 }, s: { frags: { n: 12, dmg: 4, pierce: 4 }, blastOnHit: { r: 60, dmg: 10, cap: 20 } } }),
      ]},
    ],
  },

  wrap: {
    name: 'Wrapping Paper Trapper', cost: 350, unlock: 10, r: 20,
    blurb: 'Wraps snowballs up so they crawl. Little damage.',
    base: { kind: 'proj', proj: 'wrap', range: 140, cd: 1.0, dmg: 0, pierce: 1, count: 1, spread: 0.2, speed: 600, dtype: 'wrap', slow: { f: 0.5, dur: 3 }, wrapper: true },
    paths: [
      { name: 'Sticky Wrap', ups: [
        U('Stronger Tape', 200, 'Wraps last 2s longer.', { a: { 'slow.dur': 2 } }),
        U('Double Layer', 300, 'Wrapped snowballs move even slower.', { s: { slow: { f: 0.35, dur: 5 } } }),
        U('Gift Box Trap', 1500, 'Boxes snowballs up, stopping them for 1.2s.', { s: { stun: 1.2 } }),
        U('Bubble Wrap Prison', 3800, 'Stops snowballs for 2.5s. +4 pierce.', { a: { pierce: 4 }, s: { stun: 2.5 } }),
        U('Present Prison', 20000, 'Long stops, and bosses get wrapped too.', { a: { pierce: 10 }, s: { stun: 4, slowBoss: true } }),
      ]},
      { name: 'Wide Rolls', ups: [
        U('Wider Rolls', 200, '+2 pierce.', { a: { pierce: 2 } }),
        U('Faster Wrapping', 300, 'Wraps 30% faster.', { m: { cd: 0.7 } }),
        U('Wrapping Splash', 1300, 'Paper splashes over nearby snowballs.', { s: { splash: 50 } }),
        U('Gift Shop Spree', 3600, 'Three rolls at a time, faster.', { s: { count: 3 }, m: { cd: 0.6 } }),
        U('Paper Tornado', 18000, 'A whirlwind slows everything in range, bosses included.', { s: { aura: { dps: 0, slow: 0.4, bossSlow: 0.7 } } }),
      ]},
      { name: 'Shredding Paper', ups: [
        U('Paper Cuts', 250, 'Wrapped snowballs take 1 damage per second.', { s: { burn: { dps: 1, dur: 3 } } }),
        U('Glitter Glue', 450, 'Burn grows to 2/s. Sees camo.', { s: { camo: true, burn: { dps: 2, dur: 3 } } }),
        U('Shredder Wrap', 1600, 'Wrapped snowballs take +1 damage from every hit.', { s: { vuln: 1 } }),
        U('Confetti Burst', 4000, 'Heavy shredding: 10/s burn, +2 damage taken.', { s: { vuln: 2, burn: { dps: 10, dur: 3 } } }),
        U('Paper Shredder Supreme', 22000, 'Shreds anything: 60/s burn, +5 damage taken, wraps bosses.', { s: { vuln: 5, burn: { dps: 60, dur: 3 }, slowBoss: true } }),
      ]},
    ],
  },

  reindeer: {
    name: 'Reindeer Ranger', cost: 600, unlock: 12, r: 22,
    blurb: 'Fires magic orbs that ignore ice armor.',
    base: { kind: 'proj', proj: 'orb', range: 175, cd: 0.9, dmg: 1, pierce: 3, count: 1, spread: 0.2, speed: 700, dtype: 'magic', homing: true },
    paths: [
      { name: 'Antler Magic', ups: [
        U('Glowing Antlers', 250, '+1 damage.', { a: { dmg: 1 } }),
        U('Aurora Bolt', 500, 'Orbs chain to 3 more snowballs.', { s: { bounce: 3 } }),
        U('Northern Lights', 1600, 'Chains to 6, +1 damage.', { a: { dmg: 1 }, s: { bounce: 6 } }),
        U('Sky Fury', 4500, 'Calls lightning on 5 snowballs every 2s.', { s: { storm: { cd: 2, n: 5, dmg: 15 } } }),
        U('North Star Beam', 30000, 'A blazing star-beam melts the strongest target.', { s: { beam: { dps: 400 }, storm: { cd: 1.2, n: 8, dmg: 40 } } }),
      ]},
      { name: 'Stampede', ups: [
        U('Swift Hooves', 200, 'Attacks 20% faster.', { m: { cd: 0.8 } }),
        U('Thundering Herd', 450, 'Two orbs at a time.', { s: { count: 2 } }),
        U('Second Reindeer', 1500, 'A second reindeer joins and fires too.', { s: { summons: 1 } }),
        U('Full Team', 5000, 'Three extra reindeer, faster.', { s: { summons: 3 }, m: { cd: 0.8 } }),
        U("Santa's Sleigh Team", 28000, 'Eight reindeer fire together.', { s: { summons: 8 }, a: { dmg: 4 } }),
      ]},
      { name: 'Wild Magic', ups: [
        U('Moonlight Sight', 200, 'Sees camo snowballs.', { s: { camo: true } }),
        U('Frost Breath', 400, 'Orbs slow snowballs.', { s: { slow: { f: 0.7, dur: 1 } } }),
        U('Blizzard Call', 1800, 'A blizzard slows everything in range.', { s: { aura: { dps: 1, slow: 0.6 } } }),
        U('Arctic Wind', 4000, 'Every 6s, blows snowballs in range back up the path.', { s: { wind: { cd: 6, dist: 120 } } }),
        U('Spirit of the Herd', 22000, 'Nearby towers attack 20% faster. +4 damage.', { a: { dmg: 4 }, s: { buff: { r: 230, cdMul: 0.8 } } }),
      ]},
    ],
  },

  cocoa: {
    name: 'Hot Cocoa Stand', cost: 750, unlock: 15, r: 22, support: true,
    blurb: 'Earns cash during rounds and can power up nearby towers.',
    base: { kind: 'none', range: 140, cd: 1, dmg: 0, incomeTick: { every: 4, amt: 5 } },
    paths: [
      { name: 'Bigger Mugs', ups: [
        U('Marshmallows', 500, '+$2 per serving.', { a: { 'incomeTick.amt': 2 } }),
        U('Whipped Cream', 700, '+$3 per serving.', { a: { 'incomeTick.amt': 3 } }),
        U('Cocoa Café', 2800, '+$10 per serving.', { a: { 'incomeTick.amt': 10 } }),
        U('Cocoa Factory', 7500, '+$25 per serving.', { a: { 'incomeTick.amt': 25 } }),
        U('Cocoa Empire', 45000, '+$90 per serving.', { a: { 'incomeTick.amt': 90 } }),
      ]},
      { name: 'Warm Up', ups: [
        U('Warm Mittens', 400, 'Towers in range attack 8% faster.', { s: { buff: { r: 140, cdMul: 0.92 } } }),
        U('Peppermint Kick', 800, 'Towers in range attack 15% faster.', { a: { range: 20 }, s: { buff: { r: 160, cdMul: 0.85 } } }),
        U('Cocoa Rush', 3000, '20% faster and +1 pierce for towers in range.', { s: { buff: { r: 160, cdMul: 0.8, pierceAdd: 1 } } }),
        U('Hot Chocolate Fountain', 8000, '25% faster and +1 damage for towers in range.', { s: { buff: { r: 180, cdMul: 0.75, pierceAdd: 1, dmgAdd: 1 } } }),
        U('Midnight Express Cocoa', 30000, 'Massive boost: 40% faster, +2 damage, +3 pierce.', { a: { range: 60 }, s: { buff: { r: 240, cdMul: 0.6, pierceAdd: 3, dmgAdd: 2 } } }),
      ]},
      { name: 'Cocoa Banking', ups: [
        U('Tip Jar', 300, '+$30 at the end of each round.', { a: { roundIncome: 30 } }),
        U('Gift Cards', 600, '+$80 at the end of each round.', { a: { roundIncome: 50 } }),
        U('Cocoa Bank', 2500, 'Earns 5% interest on your cash each round (max $1,000).', { s: { interest: { pct: 0.05, cap: 1000 } } }),
        U('Cocoa Investments', 6000, '+$400 per round and +2 lives per round.', { a: { roundIncome: 320, livesRegen: 2 } }),
        U('North Pole Treasury', 40000, '+$2,500 per round.', { a: { roundIncome: 2100 }, s: { interest: { pct: 0.08, cap: 4000 } } }),
      ]},
    ],
  },

  reindeerStub: null,

  workshop: {
    name: 'Christmas Workshop', cost: 1100, unlock: 20, r: 26, support: true,
    blurb: 'Makes presents worth cash, plus a bonus each round.',
    base: { kind: 'none', range: 150, cd: 0.8, dmg: 0, attacks: false, present: { every: 6, amt: 7 }, roundIncome: 25, dtype: 'sharp' },
    paths: [
      { name: 'Assembly Line', ups: [
        U('Extra Elves', 600, 'Presents worth +$3.', { a: { 'present.amt': 3 } }),
        U('Conveyor Belts', 900, 'Presents made 25% faster.', { m: { 'present.every': 0.75 } }),
        U('Toy Factory', 3500, 'Presents worth +$12.', { a: { 'present.amt': 12 } }),
        U('Mega Workshop', 9000, 'Presents worth +$30.', { a: { 'present.amt': 30 } }),
        U("Santa's Mega Workshop", 50000, 'Presents worth +$100.', { a: { 'present.amt': 100 } }),
      ]},
      { name: 'Present Delivery', ups: [
        U('Gift Wrap Station', 500, '+$60 per round.', { a: { roundIncome: 60 } }),
        U('Delivery Sleds', 900, '+$120 per round.', { a: { roundIncome: 120 } }),
        U('Export Department', 3200, '+$400 per round.', { a: { roundIncome: 400 } }),
        U('Global Distribution', 9000, '+$1,100 per round.', { a: { roundIncome: 1100 } }),
        U('Christmas Eve Empire', 45000, '+$4,000 per round.', { a: { roundIncome: 4000 } }),
      ]},
      { name: 'Workshop Defenses', ups: [
        U('Toy Soldiers', 500, 'Toy soldiers fire at snowballs in range.', { s: { attacks: true, kind: 'proj', proj: 'bullet', dmg: 1, pierce: 1, count: 1, spread: 0.1, speed: 800, cd: 0.8 } }),
        U('Nutcracker Guards', 900, '+1 damage, +2 pierce, sees camo.', { a: { dmg: 1, pierce: 2 }, s: { camo: true } }),
        U('Workshop Turrets', 2800, 'Three turrets, faster fire.', { s: { count: 3 }, m: { cd: 0.6 } }),
        U('Elf Militia', 7000, 'Nearby towers attack 15% faster. +3 damage.', { a: { dmg: 3 }, s: { buff: { r: 200, cdMul: 0.85 } } }),
        U("Santa's Arsenal", 38000, 'Heavy artillery: big damage, cracks armor, wrecks bosses.', { a: { dmg: 15 }, m: { cd: 0.4 }, s: { armorPierce: true, bossMul: 2 } }),
      ]},
    ],
  },

  kris: {
    name: 'Kris Kringle', cost: 2500, unlock: 18, r: 26,
    blurb: 'Santa spent all year training. The most powerful tower.',
    base: { kind: 'proj', proj: 'punch', range: 230, cd: 0.075, dmg: 1, pierce: 1, count: 1, spread: 0.12, speed: 1100, dtype: 'magic' },
    paths: [
      { name: "Santa's Strength", ups: [
        U('Stronger Than Ever', 1500, '+1 damage, +1 pierce.', { a: { dmg: 1, pierce: 1 } }),
        U('Christmas Fury', 2000, '+40 range, 15% faster.', { a: { range: 40 }, m: { cd: 0.85 } }),
        U('Superhuman Strength', 9000, '+3 damage, +3 pierce, punches knock snowballs back.', { a: { dmg: 3, pierce: 3 }, s: { knock: 6 } }),
        U("Santa's Wrath", 25000, 'Ground-pound shockwave every 3s.', { s: { shockwave: { cd: 3, dmg: 40, stun: 0.5 } } }),
        U('THE LEGENDARY KRIS KRINGLE', 120000, 'Unmatched power. Shockwaves deal 400.', { a: { dmg: 20 }, m: { cd: 0.5 }, s: { shockwave: { cd: 2.5, dmg: 400, stun: 0.8 }, bossMul: 2 } }),
      ]},
      { name: 'Christmas Firepower', ups: [
        U('Rapid Punches', 1200, 'Punches 20% faster.', { m: { cd: 0.8 } }),
        U('Double Impact', 1800, 'Two punches at once.', { s: { count: 2 } }),
        U('Holiday Barrage', 8000, 'Three punches that burst on impact.', { s: { count: 3, blastOnHit: { r: 30, dmg: 1, cap: 6 } } }),
        U('North Pole Devastation', 22000, '+4 damage, faster, bigger bursts.', { a: { dmg: 4 }, m: { cd: 0.6 }, s: { blastOnHit: { r: 45, dmg: 3, cap: 10 } } }),
        U('CHRISTMAS APOCALYPSE', 100000, 'Five-punch barrages of pure holiday destruction.', { s: { count: 5, bossMul: 1.5 }, a: { dmg: 12 }, m: { cd: 0.6 } }),
      ]},
      { name: 'Magical Santa', ups: [
        U('Christmas Magic', 1100, 'Sees camo snowballs.', { s: { camo: true } }),
        U('Holiday Energy', 1600, '+50 range, +2 pierce.', { a: { range: 50, pierce: 2 } }),
        U('North Pole Power', 7500, 'Nearby towers attack 15% faster, +15 range. +2 damage.', { a: { dmg: 2 }, s: { buff: { r: 260, cdMul: 0.85, rangeAdd: 15 } } }),
        U('Legendary Christmas Spirit', 20000, 'Homing star punches: +6 damage, +5 pierce.', { a: { dmg: 6, pierce: 5 }, s: { homing: true, proj: 'star' } }),
        U('THE GUARDIAN OF CHRISTMAS', 90000, 'A guardian aura that obliterates snowballs, boosts all nearby towers, and restores 5 lives a round.', { a: { range: 60 }, s: { aura: { dps: 250 }, buff: { r: 300, cdMul: 0.7, rangeAdd: 15 }, livesRegen: 5 } }),
      ]},
    ],
  },
};
delete TOWERS.reindeerStub;

// Order shown in the shop.
export const TOWER_ORDER = ['dart', 'melter', 'sniper', 'ninja', 'gingerbread', 'present', 'candy', 'wrap', 'reindeer', 'cocoa', 'workshop', 'kris'];

export const RULES = {
  maxTier: 5,
  // Only one path may go past this tier; the other two stop at it.
  crossTierCap: 2,
  snowboxUnlockRound: 26,
  campaignRounds: 100,
};

export const TARGETING = [
  { id: 'first', label: 'First' },
  { id: 'last', label: 'Last' },
  { id: 'strong', label: 'Strongest' },
  { id: 'close', label: 'Closest' },
];
