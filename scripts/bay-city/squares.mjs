// Which map squares to hold, and in what order to fetch them. Numbers only, no drawing.
export const SIZE = 256; // metres
export const RING = { near: 1, mid: 3 }; // squares out from yours: full detail, then light. The far city is always there
export const key = (i, j) => `${i},${j}`;
export const at = (x, z) => [Math.floor(x / SIZE), Math.floor(z / SIZE)];
// how many metres a spot is outside a square, 0 when inside
const gap = (x, z, i, j) => Math.max(i * SIZE - x, x - (i + 1) * SIZE, j * SIZE - z, z - (j + 1) * SIZE, 0);

// have: Map of key -> "near" | "mid". exists(i,j): is there land or river made for that square.
// keep: metres past the edge of its ring before a square is let go, so turning around doesn't fetch it again
export const plan = ({ x, z, vx = 0, vz = 0, have, exists = () => true, keep = 64 }) => {
  const [ci, cj] = at(x, z), get = [], drop = [], v = Math.hypot(vx, vz) || 1;
  const reach = (r) => r * SIZE; // metres from you to the nearest edge of a square in that ring
  for (let i = ci - RING.mid; i <= ci + RING.mid; i++) for (let j = cj - RING.mid; j <= cj + RING.mid; j++) {
    if (!exists(i, j)) continue;
    const d = Math.max(Math.abs(i - ci), Math.abs(j - cj)), now = have.get(key(i, j));
    let want = d <= RING.near ? "near" : "mid";
    if (now === "near" && want === "mid" && gap(x, z, i, j) < reach(RING.near) + keep) want = "near";
    if (now === want) continue;
    const dx = (i + 0.5) * SIZE - x, dz = (j + 0.5) * SIZE - z;
    // your own square, then ground to stand on, then what you're heading for
    const ahead = (dx * vx + dz * vz) / v / SIZE;
    get.push({ i, j, want, first: (d === 0 ? -100 : 0) + (want === "near" ? -50 : 0) + d - ahead * 0.5 });
  }
  for (const k of have.keys()) {
    const [i, j] = k.split(",").map(Number);
    if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) > RING.mid && gap(x, z, i, j) > reach(RING.mid) + keep) drop.push(k);
  }
  return { get: get.sort((a, b) => a.first - b.first), drop };
};

// The bay leaves when you're past `out` metres from its edge and is asked back at `back`, far enough that it is ready in time
export const bayWanted = ({ x, z, box, here, out = 3200, back = 2800 }) => {
  const d = Math.hypot(Math.max(box[0] - x, x - box[1], 0), Math.max(box[2] - z, z - box[3], 0));
  return here ? d < out : d < back;
};
