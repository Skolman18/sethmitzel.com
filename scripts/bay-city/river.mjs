// How fast the river may be run at a spot. 0: the boat's everyday top speed. 1: wide open river, where the top speed is raised by MORE.
// Numbers only. `open(x,z)` says whether there is water there and its ground is already in, so the boat never outruns the map
export const MORE = 0.68;
const fade = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// slow: [x, z, r, R] is everyday speed within r metres of a place, and no longer held back past R
export const openness = (x, z, dx, dz, open, slow) => {
  let k = 1;
  for (const s of slow) { k = Math.min(k, fade(Math.hypot(x - s[0], z - s[1]), s[2], s[3])); if (!k) return 0; }
  // room to both sides, a shore or a bank of sand closer than 24 m means everyday speed
  let side = 72;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); for (let r = 24; r < side; r += 12) if (!open(x + c * r, z + s * r)) { side = r; break; } }
  k = Math.min(k, fade(side, 24, 72)); if (!k) return 0;
  // and clear water ahead: about four seconds of it
  let far = 300;
  for (let r = 50; r < 300; r += 25) if (!open(x + dx * r, z + dz * r)) { far = r; break; }
  return Math.min(k, fade(far, 90, 280));
};
