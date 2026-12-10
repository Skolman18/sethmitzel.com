// Campaign waves. Each round is a hand-designed list of groups:
//   "type count/gap@start"  — count enemies of a type, `gap` seconds apart,
//   starting `start` seconds into the round. Groups are separated by ";".
// Rounds 81+ also scale health and speed (see roundScale).
import { dpow } from './dmath.js';
import { ENEMIES } from './config.js';

const DESIGN = [
  /* 1 */ 'basic 20/0.9',
  /* 2 */ 'basic 30/0.7',
  /* 3 */ 'basic 35/0.6',
  /* 4 */ 'basic 25/0.5; basic 15/0.3@15',
  /* 5 */ 'basic 40/0.45',
  /* 6 */ 'basic 25/0.5; fast 6/1.2@4',
  /* 7 */ 'basic 30/0.4; fast 12/0.8@6',
  /* 8 */ 'fast 20/0.5; basic 30/0.35@3',
  /* 9 */ 'fast 30/0.4',
  /* 10 */ 'basic 50/0.25; fast 25/0.4@4',
  /* 11 */ 'packed 6/1.2; basic 30/0.3@2',
  /* 12 */ 'packed 12/0.9; fast 20/0.35@5',
  /* 13 */ 'packed 20/0.7; basic 40/0.2@2',
  /* 14 */ 'packed 25/0.5; fast 30/0.3@6',
  /* 15 */ 'packed 40/0.4',
  /* 16 */ 'armored 4/2; packed 20/0.5@3',
  /* 17 */ 'armored 8/1.5; fast 40/0.2@4',
  /* 18 */ 'packed 50/0.3; armored 6/1@8',
  /* 19 */ 'armored 10/1; packed 20/0.4@5',
  /* 20 */ 'armored 12/0.9; fast 40/0.2@3; packed 20/0.4@12',
  /* 21 */ 'explosive 8/1.4; packed 30/0.35@2',
  /* 22 */ 'camo 10/1; packed 30/0.3@4',
  /* 23 */ 'armored 25/0.5; explosive 10/1@6',
  /* 24 */ 'camo 20/0.6; armored 10/0.8@6',
  /* 25 */ 'frozen 4/2.5; packed 50/0.25@2',
  /* 26 */ 'frozen 8/1.5; explosive 12/0.8@6; camo 15/0.5@10',
  /* 27 */ 'giant 1/1; armored 30/0.4@3',
  /* 28 */ 'frozen 12/1.1; camo 30/0.4@5',
  /* 29 */ 'giant 3/4; packed 60/0.2@1',
  /* 30 */ 'frozen 18/0.8; armored 30/0.35@6; explosive 15/0.6@10',
  /* 31 */ 'giant 5/3; camo 30/0.3@2',
  /* 32 */ 'reinforced 2/4; frozen 10/0.9@3',
  /* 33 */ 'reinforced 3/3; giant 6/2@4',
  /* 34 */ 'reinforced 5/2.5; explosive 25/0.4@4',
  /* 35 */ 'giant 8/2; camo 40/0.25@3',
  /* 36 */ 'frostGiant 1/1; frozen 20/0.6@6',
  /* 37 */ 'camo 60/0.18; frozen 15/0.8@4',
  /* 38 */ 'frostGiant 1/1; reinforced 6/2@4',
  /* 39 */ 'giant 15/1.2; explosive 40/0.25@6',
  /* 40 */ 'frostGiant 2/10; frozen 25/0.5@3',
  /* 41 */ 'reinforced 15/1.2; camo 50/0.2@2',
  /* 42 */ 'elite 1/1; frozen 30/0.4@3',
  /* 43 */ 'giant 20/0.9; reinforced 10/1.3@5',
  /* 44 */ 'frostGiant 3/6; explosive 50/0.2@4',
  /* 45 */ 'elite 3/4; reinforced 15/1@3',
  /* 46 */ 'frostGiant 3/5; camo 80/0.15@3',
  /* 47 */ 'elite 5/3; giant 20/0.8@2',
  /* 48 */ 'reinforced 30/0.6; frostGiant 2/7@8',
  /* 49 */ 'elite 8/2.5; frozen 50/0.3@4',
  /* 50 */ 'frostGiant 6/4; elite 4/3@6; reinforced 20/0.7@12',
  /* 51 */ 'elite 10/2; giant 30/0.6@2',
  /* 52 */ 'frostGiant 8/3; camo 100/0.12@2',
  /* 53 */ 'reinforced 40/0.5; elite 8/2@6',
  /* 54 */ 'frostGiant 10/2.5; explosive 80/0.15@3',
  /* 55 */ 'elite 15/1.5; frozen 60/0.25@2',
  /* 56 */ 'frostGiant 14/2.2; reinforced 30/0.5@4',
  /* 57 */ 'elite 20/1.2; giant 40/0.5@5',
  /* 58 */ 'frostGiant 16/2; elite 10/1.5@8',
  /* 59 */ 'reinforced 60/0.35; elite 15/1.2@4',
  /* 60 */ 'colossus 1/1; frostGiant 8/3@6',
  /* 61 */ 'elite 25/1; camo 120/0.1@2',
  /* 62 */ 'frostGiant 20/1.6; reinforced 40/0.4@3',
  /* 63 */ 'elite 30/0.8; frozen 80/0.2@4; giant 40/0.4@10',
  /* 64 */ 'colossus 2/12; elite 15/1@6',
  /* 65 */ 'frostGiant 25/1.4; explosive 120/0.1@3',
  /* 66 */ 'elite 40/0.7; reinforced 50/0.35@5',
  /* 67 */ 'colossus 2/10; frostGiant 12/2@4',
  /* 68 */ 'elite 45/0.6; frostGiant 15/1.5@6',
  /* 69 */ 'reinforced 100/0.2; elite 30/0.7@6',
  /* 70 */ 'colossus 3/8; elite 30/0.8@5',
  /* 71 */ 'frostGiant 30/1.1; camo 150/0.08@3',
  /* 72 */ 'elite 60/0.45; frozen 100/0.15@3',
  /* 73 */ 'colossus 4/7; reinforced 60/0.3@5',
  /* 74 */ 'frostGiant 40/0.9; elite 40/0.5@6',
  /* 75 */ 'colossus 5/6; frostGiant 20/1.2@6',
  /* 76 */ 'elite 80/0.35; giant 80/0.25@4',
  /* 77 */ 'colossus 6/5; elite 40/0.5@5',
  /* 78 */ 'frostGiant 50/0.7; reinforced 80/0.25@4',
  /* 79 */ 'colossus 7/4.5; frostGiant 25/1@6',
  /* 80 */ 'colossus 8/4; elite 60/0.4@5; frostGiant 20/1@15',
  /* 81 */ 'elite 100/0.3',
  /* 82 */ 'colossus 8/3.5; frostGiant 30/0.8@4',
  /* 83 */ 'frostGiant 60/0.6; elite 50/0.4@5',
  /* 84 */ 'colossus 10/3; reinforced 120/0.18@4',
  /* 85 */ 'elite 120/0.25; frostGiant 30/0.8@6',
  /* 86 */ 'colossus 12/2.6',
  /* 87 */ 'frostGiant 80/0.45; elite 80/0.3@5',
  /* 88 */ 'colossus 12/2.4; elite 60/0.35@6',
  /* 89 */ 'frostGiant 100/0.4; camo 200/0.06@3',
  /* 90 */ 'colossus 15/2.2; frostGiant 40/0.6@8',
  /* 91 */ 'elite 160/0.2; colossus 6/3@6',
  /* 92 */ 'colossus 16/2; frostGiant 60/0.4@6',
  /* 93 */ 'frostGiant 120/0.3; elite 100/0.25@5',
  /* 94 */ 'colossus 18/1.8; elite 80/0.3@5',
  /* 95 */ 'colossus 20/1.6; frostGiant 60/0.4@8',
  /* 96 */ 'elite 200/0.15; colossus 10/2@6',
  /* 97 */ 'colossus 22/1.5; frostGiant 80/0.35@6',
  /* 98 */ 'colossus 25/1.4; elite 120/0.2@5',
  /* 99 */ 'colossus 28/1.2; frostGiant 100/0.3@6',
  /* 100 */ 'jackFrost 1/1; colossus 6/5@12; elite 40/0.5@25',
];

// Short story beats shown when a round starts.
export const ROUND_NOTES = {
  1: 'Jack Frost\'s first snowballs roll toward the workshop. Place a Dart Elf next to the path!',
  6: 'Fast snowballs! They zip past slow towers.',
  11: 'Packed snowballs split into two when you break them.',
  16: 'Ice-Armored snowballs: plain darts bounce off. Use Snow Melters, presents, magic, or armor-cracking upgrades.',
  21: 'Explosive snowballs burst into fast ones.',
  22: 'Camo snowballs! Only Ninja Elves and towers with camo sight can target them.',
  25: 'Frozen snowballs shrug off slows and half of explosive damage.',
  27: 'A Giant Snowball rolls in. It hides four packed snowballs.',
  32: 'Reinforced snowballs: layers of packed ice and armor.',
  36: 'BOSS: A Frost Giant approaches! Set towers to Strongest and focus your firepower.',
  42: "Jack Frost's Elite snowballs have arrived. Expect them often.",
  60: 'BOSS: The Frost Colossus. It carries three Frost Giants inside.',
  81: 'Jack Frost is pouring power into his army. Snowballs are getting tougher every round.',
  90: 'Ten rounds to go. Jack Frost is watching.',
  100: 'FINAL BATTLE: JACK FROST himself! He freezes nearby towers and calls in reinforcements.',
};

function parse(str) {
  return str.split(';').map((g) => {
    const m = g.trim().match(/^(\w+)\s+(\d+)\/([\d.]+)(?:@([\d.]+))?$/);
    if (!m || !ENEMIES[m[1]]) throw new Error('Bad round group: ' + g);
    return { type: m[1], count: +m[2], gap: +m[3], start: +(m[4] || 0) };
  });
}

export const CAMPAIGN = DESIGN.map(parse);

export function roundScale(r) {
  if (r <= 60) return { hp: 1, speed: 1 };
  if (r <= 80) return { hp: 1 + (r - 60) * 0.04, speed: 1 + (r - 60) * 0.003 };
  if (r <= 100) return { hp: 1.8 + (r - 80) * 0.08, speed: 1.06 + (r - 80) * 0.004 };
  // Endless: keeps climbing forever.
  const k = r - 100;
  return { hp: 3.4 * dpow(1.06, k), speed: Math.min(1.14 + k * 0.006, 2.2) };
}

// Endless rounds (101+): rotate through tougher mixes, always growing.
const ENDLESS_MIXES = [
  (n) => `colossus ${n}/1.2; elite ${n * 4}/0.15@4`,
  (n) => `frostGiant ${n * 4}/0.3; colossus ${Math.ceil(n / 2)}/2@6`,
  (n) => `elite ${n * 8}/0.1; reinforced ${n * 6}/0.1@3`,
  (n) => `colossus ${n + 2}/1.1; frostGiant ${n * 3}/0.35@5; camo ${n * 10}/0.05@2`,
  (n) => `colossus ${n * 2}/0.9`,
];

export function getRound(r) {
  if (r >= 1 && r <= CAMPAIGN.length) return { groups: CAMPAIGN[r - 1], ...roundScale(r) };
  const k = r - 100;
  const n = 20 + Math.floor(k * 1.5);
  return { groups: parse(ENDLESS_MIXES[k % ENDLESS_MIXES.length](n)), ...roundScale(r) };
}

// Total "snowball layers" a round contains (used for leak cost and testing).
export function rbe(type) {
  const e = ENEMIES[type];
  let t = e.hp;
  for (const [c, n] of e.children) t += rbe(c) * n;
  return t;
}
