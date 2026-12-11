// Plain-language guide to every defender: what it does, which snowballs it handles,
// and when to use it. Ratings: 2 = great, 1 = okay / needs an upgrade, 0 = can't or poor.
// Upgrade names in notes match config.js, so players can find them in the upgrade panel.

export const TRAITS = [
  { id: 'camo', name: 'Camo', short: 'Camo', icon: '👁', what: 'Camo snowballs are invisible to most towers. A tower needs camo sight to aim at them.' },
  { id: 'armor', name: 'Ice armor', short: 'Armor', icon: '🛡', what: 'Ice-armored snowballs take only half damage from sharp attacks (darts, cookies, canes, bullets). Heat, explosions and magic hit them fully.' },
  { id: 'frozen', name: 'Frozen', short: 'Frozen', icon: '❄', what: 'Frozen snowballs can\'t be slowed (except by Wrapping Paper) and take half damage from explosions.' },
  { id: 'crowds', name: 'Crowds', short: 'Groups', icon: '👥', what: 'Big tight groups late in a round. Towers that hit many snowballs at once shine here.' },
  { id: 'bosses', name: 'Bosses', short: 'Bosses', icon: '👑', what: 'Frost Giants, Colossi and Jack Frost have huge health and shrug off slows. You need heavy single-target damage.' },
];

export const TOWER_INFO = {
  dart: {
    role: 'Starter attacker',
    does: 'Throws darts at the closest snowballs. Cheap and quick.',
    rate: {
      camo: [1, 'Needs Snow Goggles (Range & Utility, tier 2)'],
      armor: [1, 'Half damage until Frozen Precision (Range & Utility, tier 3)'],
      frozen: [2, 'Darts hit frozen snowballs normally'],
      crowds: [1, 'Better with Piercing Darts or Triple Toss'],
      bosses: [0, 'Weak until North Pole Deadeye (Master Marksman, tier 5)'],
    },
    strengths: ['Cheapest attacker', 'Good all round early on'],
    weaknesses: ['Ice armor and bosses without upgrades'],
    best: 'Your first towers. Buy a few along the start of the path.',
  },
  melter: {
    role: 'Close-range crowd burner',
    does: 'Fires hot nails in all six directions at once. Heat ignores ice armor.',
    rate: {
      camo: [0, 'Can\'t see camo. Pair it with a Ninja Elf\'s Camouflage Detection'],
      armor: [2, 'Heat does full damage; Melting Aura strips armor off'],
      frozen: [2, 'Melting Aura thaws frozen snowballs'],
      crowds: [2, 'Hits everything around it'],
      bosses: [1, 'Arctic Annihilator (Inferno, tier 5) melts bosses'],
    },
    strengths: ['Shreds groups passing close by', 'Great against ice armor'],
    weaknesses: ['Short range', 'No camo sight'],
    best: 'Tucked inside a corner or loop where the path wraps around it.',
  },
  sniper: {
    role: 'Map-wide sharpshooter',
    does: 'Shoots one snowball anywhere on the map, aiming for the strongest by default.',
    rate: {
      camo: [1, 'Needs Armor-Piercing Rounds (Special Ammunition, tier 3)'],
      armor: [1, 'Half damage until Ice-Piercing Rounds (Special Ammunition, tier 1)'],
      frozen: [2, 'Hits frozen snowballs normally'],
      crowds: [0, 'One snowball per shot'],
      bosses: [2, 'Master Sniper and One-Shot Wonder are boss killers'],
    },
    strengths: ['Reaches the whole map', 'Picks off tough snowballs and bosses'],
    weaknesses: ['Slow, one target at a time'],
    best: 'Anywhere, even far from the path. Leave it on Strongest.',
  },
  ninja: {
    role: 'Camo hunter',
    does: 'Throws homing cookie shurikens fast. Sees camo snowballs from the start.',
    rate: {
      camo: [2, 'Sees camo; Camouflage Detection reveals it to nearby towers too'],
      armor: [1, 'Half damage until Master of Shadows (Shadow Ninja, tier 4)'],
      frozen: [2, 'Hits frozen snowballs normally'],
      crowds: [1, 'Fast throws, small pierce'],
      bosses: [1, 'Grandmaster Ninja stuns bosses with frost bombs'],
    },
    strengths: ['Built-in camo sight', 'Shurikens never miss'],
    weaknesses: ['Ice armor without upgrades'],
    best: 'Your answer to camo rounds. One or two near the middle of the path.',
  },
  gingerbread: {
    role: 'Slowing attacker',
    does: 'Throws gingerbread men that hit a few snowballs and slow them down.',
    rate: {
      camo: [0, 'Can\'t see camo'],
      armor: [1, 'Half damage until Hard Tack (Cookie Cannoneer, tier 3)'],
      frozen: [1, 'Hits them, but frozen snowballs can\'t be slowed'],
      crowds: [1, 'Slowing bunches groups up for other towers'],
      bosses: [1, 'Royal Icing Lockdown slows bosses; Ginger Giant flattens them'],
    },
    strengths: ['Damage plus slow in one tower', 'Buys time for everything else'],
    weaknesses: ['No camo sight', 'Slow does nothing to frozen snowballs'],
    best: 'Near the start of the path so the slow helps every tower after it.',
  },
  present: {
    role: 'Explosives',
    does: 'Lobs presents that explode, hitting every snowball in the blast.',
    rate: {
      camo: [1, 'Can\'t aim at camo, but blasts still catch camo snowballs nearby'],
      armor: [2, 'Explosions do full damage to ice armor'],
      frozen: [1, 'Half damage until Bow-Tie Blast (Heavy Ordnance, tier 3)'],
      crowds: [2, 'Best crowd clearer in the game'],
      bosses: [1, 'Mega Present and Coal Crusher hit bosses 3 to 4 times harder'],
    },
    strengths: ['Wipes out big groups', 'Breaks ice armor'],
    weaknesses: ['Frozen snowballs early', 'Can\'t target camo on its own'],
    best: 'Where snowballs bunch up: corners and the end of long straight stretches.',
  },
  candy: {
    role: 'Line piercer',
    does: 'Shoots fast candy canes that go straight through a whole line of snowballs.',
    rate: {
      camo: [1, 'Needs Peppermint Blast (Sweet Shrapnel, tier 4)'],
      armor: [1, 'Half damage until Striped Steel (Peppermint Piercing, tier 2)'],
      frozen: [2, 'Hits frozen snowballs normally'],
      crowds: [2, 'One cane can hit 8+ snowballs in a row'],
      bosses: [1, 'The Great Candy Spear (Peppermint Piercing, tier 5)'],
    },
    strengths: ['Long range', 'Huge pierce down straight paths'],
    weaknesses: ['Ice armor until Striped Steel'],
    best: 'Lined up with a long straight stretch of path.',
  },
  wrap: {
    role: 'Support: slow and trap',
    does: 'Wraps snowballs so they crawl. It does almost no damage on its own.',
    rate: {
      camo: [1, 'Needs Glitter Glue (Shredding Paper, tier 2)'],
      armor: [1, 'Slows armored snowballs fine, but doesn\'t pop them'],
      frozen: [2, 'The only tower that can slow frozen snowballs'],
      crowds: [1, 'Wrapping Splash and Paper Tornado wrap groups'],
      bosses: [1, 'Present Prison and Paper Shredder Supreme wrap bosses too'],
    },
    strengths: ['Slows anything, even frozen', 'Makes every nearby tower better'],
    weaknesses: ['Barely pops anything without Shredding Paper'],
    best: 'Next to your strongest attackers, so wrapped snowballs sit in their range.',
  },
  reindeer: {
    role: 'Magic attacker',
    does: 'Fires homing magic orbs. Magic ignores ice armor and never misses.',
    rate: {
      camo: [1, 'Needs Moonlight Sight (Wild Magic, tier 1). Cheap!'],
      armor: [2, 'Magic does full damage to ice armor'],
      frozen: [2, 'Magic hits frozen snowballs normally'],
      crowds: [1, 'Orbs pierce 3; Stampede adds more reindeer'],
      bosses: [1, 'North Star Beam (Antler Magic, tier 5) burns bosses'],
    },
    strengths: ['Handles ice armor and frozen', 'Homing orbs'],
    weaknesses: ['Pricier than the basic elves'],
    best: 'Mid-path when ice-armored snowballs start showing up.',
  },
  cocoa: {
    role: 'Money maker and booster',
    does: 'Earns cash during every round. Warm Up upgrades make nearby towers attack faster.',
    rate: {
      camo: [0, 'Doesn\'t attack'],
      armor: [0, 'Doesn\'t attack'],
      frozen: [0, 'Doesn\'t attack'],
      crowds: [0, 'Doesn\'t attack'],
      bosses: [0, 'Doesn\'t attack'],
    },
    strengths: ['Pays for itself over time', 'Warm Up speeds up your attackers'],
    weaknesses: ['Pops nothing, so build defense first'],
    best: 'Early in a calm stretch, so it has time to pay back. Put boosted ones next to attackers.',
  },
  workshop: {
    role: 'Money maker',
    does: 'Makes presents worth cash and pays a bonus every round. Workshop Defenses adds toy soldiers that fight.',
    rate: {
      camo: [1, 'Only with Nutcracker Guards (Workshop Defenses, tier 2)'],
      armor: [1, 'Santa\'s Arsenal (Workshop Defenses, tier 5) cracks armor'],
      frozen: [1, 'Only with Workshop Defenses'],
      crowds: [1, 'Only with Workshop Defenses'],
      bosses: [1, 'Santa\'s Arsenal wrecks bosses'],
    },
    strengths: ['Biggest money maker', 'Bonus cash every round'],
    weaknesses: ['Doesn\'t fight unless you buy Workshop Defenses'],
    best: 'Somewhere safe. Buy it when your defense is holding comfortably.',
  },
  kris: {
    role: 'Late-game powerhouse',
    does: 'Santa punches at incredible speed with pure Christmas magic.',
    rate: {
      camo: [1, 'Needs Christmas Magic (Magical Santa, tier 1)'],
      armor: [2, 'Magic does full damage to ice armor'],
      frozen: [2, 'Magic hits frozen snowballs normally'],
      crowds: [2, 'Santa\'s Wrath adds ground-pound shockwaves'],
      bosses: [2, 'Built to take down bosses and Jack Frost'],
    },
    strengths: ['Strongest tower in the game', 'Great against everything'],
    weaknesses: ['Very expensive'],
    best: 'Late game, guarding the stretch where bosses walk longest.',
  },
};

// One-line "good against / weak against" summary used in small spaces.
export function quickMatchup(type) {
  const info = TOWER_INFO[type]; if (!info) return '';
  const good = TRAITS.filter((t) => info.rate[t.id][0] === 2).map((t) => t.name.toLowerCase());
  const bad = TRAITS.filter((t) => info.rate[t.id][0] === 0).map((t) => t.name.toLowerCase());
  const parts = [];
  if (good.length) parts.push(`Great vs ${good.join(', ')}`);
  if (bad.length && bad.length < TRAITS.length) parts.push(`can't handle ${bad.join(', ')}`);
  return parts.join('; ');
}
