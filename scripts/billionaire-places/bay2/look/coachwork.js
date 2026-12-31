import { badge } from "./badges.js";
import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// Axle spacing and front overhang in metres, for wheel centres and damage anchors.
const profiles = {
  cyber: [3.635, 0.935],
  charger: [3.052, 0.96],
  f150: [3.694, 0.96],
  f250: [4.064, 0.98],
  silver: [3.744, 0.97],
  colorado: [3.337, 0.88],
  malibu: [2.83, 0.99],
  honda: [2.700, 1.0026],
  tesla: [2.96, 0.96],
  lambo: [2.62, 1.01],
  kia: [2.815, 0.93],
  tundra: [3.701, 1.01],
  runner: [2.85, 0.95],
  deville: [2.934, 1.046],
  escalade: [3.071, 0.975],
  explorer: [3.025, 0.88],
  grandam: [2.72, 0.99],
  ram: [3.672, 0.98],
  subaru: [2.745, 0.98],
};
export function anchor(n, k) {
  const [span, over] = profiles[n],
    { l, f, b } = k;
  k.f = over - l;
  k.b = k.f + span;
  // Smooth transitions between the two rigid axle zones, with fixed bumper ends.
  function shift(z) {
    if (z < f) return k.f + ((z - f) * (k.f + l)) / (f + l);
    if (z > b) return k.b + ((z - b) * (l - k.b)) / (l - b);
    return k.f + ((z - f) * span) / (b - f);
  }
  k.dr = k.dr.map(shift);
  k.mir[2] = shift(k.mir[2]);
  k.hood = k.hood.map((v, i) => (i === 2 ? v : shift(v)));
}
// Grille aperture width, centre height, height, lower/upper width ratio, corner cut,
// horizontal slat count (negative for vertical ribs), headlamp rise, light depth.
const faces = {
  f150: [1.23, 0.5, 0.27, 0.97, 0.075, 2, 0, 0.38],
  f250: [1.26, 0.51, 0.286, 1, 0.042, 4, 0, 0.46],
  silver: [1.33, 0.49, 0.29, 1, 0.034, 3, 0.012, 0.25],
  colorado: [1.19, 0.45, 0.26, 0.8, 0.065, 3, 0.05, 0.26],
  tundra: [1.32, 0.455, 0.365, 1.19, 0.1, -15, 0.038, 0.24],
  ram: [1.21, 0.505, 0.273, 0.91, 0.105, 5, 0.016, 0.27],
  runner: [1.065, 0.324, 0.197, 1.24, 0.045, 4, 0.061, 0.23],
  honda: [1.17, 0.48, 0.227, 0.79, 0.061, 4, 0.024, 0.22],
  kia: [1.27, 0.473, 0.188, 0.9, 0.03, 3, 0.018, 0.49],
  explorer: [1.16, 0.469, 0.185, 0.82, 0.046, 4, 0.036, 0.31],
  escalade: [1.34, 0.47, 0.32, 0.86, 0.068, 7, 0.005, 0.16],
  subaru: [1.03, 0.443, 0.19, 0.74, 0.05, 3, 0.034, 0.34],
  charger: [1.17, 0.494, 0.119, 1.03, 0.04, 1, 0.026, 0.56],
  deville: [0.912, 0.494, 0.207, 0.87, 0.04, -16, 0, 0.57],
  malibu: [1.084, 0.395, 0.206, 0.76, 0.052, 4, 0.06, 0.27],
  grandam: [0.81, 0.441, 0.105, 0.82, 0.035, 2, 0.05, 0.57],
  tesla: [0, 0.454, 0.142, 1, 0, 0, 0.092, 0.4],
  lambo: [0, 0.452, 0.15, 1, 0, 0, 0.084, 0.52],
};
export function fascia(n, k, bar, finish) {
  const { w: W, l: L, roof: H } = k,
    [width, cy, ht, ratio, cut, ribs, rise, depth] = faces[n];
  const M = cy * H,
    h = ht * H,
    A = (width * W) / 2,
    B = A * ratio,
    F = -L - 0.043;
  const dark = "#10161d",
    silver = "#b7c0c6",
    ice = "#effaff",
    red = "#cf1323",
    gold = "#f4b335";
  const bright = [
    "f250",
    "silver",
    "ram",
    "deville",
    "escalade",
    "explorer",
    "tundra",
  ].includes(n);
  function panel(c, id, points, z = F, d = 0.085, part = 3) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const q = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
    q.deleteAttribute("uv");
    finish(mergeVertices(q.translate(0, 0, z)), c, id, part);
  }
  function stripe(c, id, x1, y1, x2, y2, w, z = F - 0.013, part = 3) {
    bar(
      c,
      id,
      (x1 + x2) / 2,
      (y1 + y2) / 2,
      z,
      Math.hypot(x2 - x1, y2 - y1) + 0.003,
      w,
      0.013,
      part,
      Math.atan2(y2 - y1, x2 - x1),
    );
  }
  function disc(c, id, x, y, w, t, z = F - 0.025) {
    finish(
      new T.SphereGeometry(1, 16, 8).scale(w, t, 0.012).translate(x, y, z),
      c,
      id,
      3,
    );
  }
  if (k.tail === "gate") {
    // Below the lights, extend the bumper across both fenders.
    const c = ["f250", "silver", "ram"].includes(n) ? silver : "#252830";
    bar(c, c === silver ? 3 : 2, 0, 0.451, -L - 0.031, 1.63, 0.132, 0.112);
    for (const s of [-1, 1]) {
      bar(dark, 2, s * 0.706, 0.457, -L - 0.065, 0.195, 0.089, 0.102);
      bar(ice, 6, s * 0.706, 0.457, -L - 0.121, 0.141, 0.033, 0.015);
    }
  }
  if (A) {
    const frame = (v) => {
      let a = A + v,
        b = B + v,
        top = M + h / 2 + v,
        bot = M - h / 2 - v;
      return [
        [-a + cut, top],
        [a - cut, top],
        [a, top - cut],
        [b, bot + cut],
        [b - cut, bot],
        [-b + cut, bot],
        [-b, bot + cut],
        [-a, top - cut],
      ];
    };
    panel(
      bright ? silver : "#303840",
      bright ? 3 : 2,
      frame(n === "tundra" ? 0.059 : 0.027),
      F + 0.009,
      0.118,
    );
    panel(dark, 2, frame(0));
    if (k.tail !== "deck")
      for (let j = -9; j <= 9; j++) {
        bar(
          "#292d31",
          2,
          j * 0.093 * Math.min(A, B),
          M,
          F - 0.004,
          0.008,
          h - 0.055,
          0.01,
        );
      }
    for (let i = 1; i <= Math.abs(ribs); i++) {
      const f = i / (1 + Math.abs(ribs)),
        vert = ribs < 0;
      const len = vert ? h - 0.035 : 2 * (B + (A - B) * f) - 0.046;
      bar(
        bright && n !== "tundra" ? silver : "#404951",
        bright && n !== "tundra" ? 3 : 2,
        vert ? (f - 0.5) * 1.92 * Math.min(A, B) : 0,
        M + (vert ? 0 : (f - 0.5) * h),
        F - 0.007,
        vert ? 0.013 : len,
        vert ? len : n === "f250" ? 0.047 : 0.016,
        0.017,
      );
    }
  }
  const low = H * (n === "lambo" ? 0.245 : 0.268);
  if (!["tundra", "runner", "escalade"].includes(n)) {
    panel(
      dark,
      2,
      [
        [-0.63, low + 0.056],
        [0.63, low + 0.056],
        [0.53, low - 0.066],
        [-0.53, low - 0.066],
      ],
      F + 0.011,
      0.144,
    );
    stripe("#42464d", 2, -0.54, low, 0.54, low, 0.012);
  }
  for (const s of [-1, 1]) {
    const u =
        W *
        (["tesla", "lambo", "charger"].includes(n)
          ? 0.48
          : n === "grandam"
            ? 0.44
            : Math.min(0.68, A / W - 0.018)),
      v = W * 0.919;
    const y = M + h * 0.34 + (n === "malibu" ? 0.086 : 0),
      t = h * depth;
    const side = (pts) => pts.map(([x, y]) => [s * x, y]);
    if (n === "runner") continue;
    panel(
      "#202b36",
      2,
      side([
        [u, y + t * 0.43],
        [v - 0.03, y + rise + t * 0.43],
        [v, y + rise + t * 0.25],
        [v - 0.025, y + rise - t * 0.63],
        [u + 0.04, y - t * 0.63],
      ]),
      F - 0.003,
      0.187,
    );
    const lamp = (a, b, c, d, w = 0.023) =>
      stripe(ice, 6, s * a, b, s * c, d, w, F - 0.026);
    lamp(u + 0.022, y + t * 0.3, v - 0.025, y + rise + t * 0.3);
    if (n === "lambo") {
      lamp(u + 0.095, y - 0.028, v - 0.11, y + rise + 0.01);
      lamp(v - 0.11, y + rise + 0.01, v - 0.028, y + rise - 0.041);
      panel(
        dark,
        2,
        side([
          [0.36, 0.2],
          [0.64, 0.38],
          [0.87, 0.36],
          [0.9, 0.2],
        ]),
        F - 0.004,
        0.2,
      );
    } else {
      for (let j = 0; j < 3; j++)
        disc(
          j === 2 ? "#f2b24d" : "#b5c9d9",
          j === 2 ? 7 : 3,
          s * (u + (v - u) * (0.3 + j * 0.26)),
          y + rise * (0.3 + j * 0.26) - t * 0.15,
          Math.min(0.038, (v - u) * 0.1),
          Math.min(0.033, t * 0.23),
        );
    }
    if (
      [
        "f150",
        "f250",
        "silver",
        "tundra",
        "escalade",
        "kia",
        "colorado",
      ].includes(n)
    ) {
      const bottom = n === "escalade" ? H * 0.258 : M - h * 0.388;
      const size = n === "escalade" ? 0.073 : n === "kia" ? 0.145 : 0.198;
      const lx = v - 0.055;
      panel(
        "#17212a",
        2,
        side([
          [lx - size, y],
          [lx + 0.025, y],
          [lx + 0.008, bottom - 0.024],
          [lx - size, bottom - 0.024],
        ]),
        F - 0.001,
        0.114,
      );
      for (const f of [0.19, 0.45, 0.72]) {
        const yy = bottom + (y - bottom) * f;
        stripe(
          n === "silver" && f === 0.45 ? gold : silver,
          7,
          s * (lx - size + 0.012),
          yy,
          s * (lx - 0.015),
          yy,
          0.027,
          F - 0.022,
        );
      }
      lamp(v - 0.03, y + rise + t * 0.3, v - 0.056, bottom, 0.032);
      if (!["escalade", "kia"].includes(n))
        lamp(v - 0.056, bottom, u + 0.035, bottom, 0.031);
      if (n === "f250" || n === "kia")
        lamp(u + 0.046, y + t * 0.24, u + 0.046, bottom + 0.04);
    }
    if (n === "charger" || n === "tesla")
      lamp(u + 0.022, y + t * 0.3, u + 0.11, y - 0.035);

    if (n !== "tesla" && n !== "lambo") {
      bar("#434448", 2, s * 0.67, H * 0.184, L - 0.231, 0.092, 0.089, 0.348, 4);
      const p = s * 0.67;
      for (const [radius, c, id] of [
        [0.052, silver, 3],
        [0.041, dark, 2],
      ])
        finish(
          new T.CylinderGeometry(radius, radius, 0.155, 16)
            .rotateX(Math.PI / 2)
            .translate(p, H * 0.184, L - (id === 3 ? 0.033 : 0.03)),
          c,
          id,
          4,
        );
    }
  }
  // Emblem plinth is independent of the grille ribs.
  const badgeY =
    n === "malibu"
      ? M + h * 0.46
      : n === "runner"
        ? 0.958
        : n === "tundra"
          ? M + 0.19
          : n === "lambo"
            ? M - 0.054
            : M;
  const badgeW =
    {
      ram: 0.205,
      tesla: 0.131,
      lambo: 0.081,
      charger: 0.102,
      grandam: 0.078,
      kia: 0.226,
      runner: 0.226,
      tundra: 0.252,
    }[n] || 0.207;
  if (n === "runner") {
    panel(
      dark,
      2,
      [
        [-0.46, 1.04],
        [0.46, 1.04],
        [0.536, 0.884],
        [-0.536, 0.884],
      ],
      F - 0.024,
    );
    panel(
      "#ffffff",
      0,
      [
        [-0.54, 0.887],
        [0.54, 0.887],
        [0.574, 0.789],
        [-0.574, 0.789],
      ],
      F - 0.033,
    );
    for (const s of [-1, 1]) {
      const shape = (points) => points.map(([x, y]) => [s * x, y]);
      panel(
        dark,
        2,
        shape([
          [0.638, 0.827],
          [0.806, 0.776],
          [0.831, 0.58],
          [0.76, 0.453],
          [0.707, 0.426],
          [0.723, 0.561],
        ]),
        F - 0.018,
        0.124,
      );
      disc(silver, 3, s * 0.753, 0.625, 0.068, 0.068, F - 0.047);
      disc(ice, 6, s * 0.753, 0.625, 0.047, 0.047, F - 0.059);
      panel(
        "#273444",
        2,
        shape([
          [0.468, 0.998],
          [0.838, 1.052],
          [0.895, 0.984],
          [0.814, 0.846],
          [0.61, 0.827],
        ]),
        F - 0.026,
        0.18,
      );
      for (const x of [0.65, 0.765]) {
        disc(silver, 3, s * x, 0.935, 0.056, 0.057, F - 0.049);
        disc(ice, 6, s * x, 0.935, 0.035, 0.035, F - 0.063);
      }
      stripe(ice, 6, s * 0.57, 0.992, s * 0.842, 1.016, 0.016, F - 0.06);
    }
    bar("#a5acaf", 3, 0, 0.369, F - 0.04, 0.92, 0.085, 0.09);
  }
  if (n === "grandam")
    bar("#ffffff", 0, 0, M, F - 0.023, 0.089, h + 0.033, 0.07);
  if (n === "charger") bar(dark, 2, 0, M, F - 0.032, 0.4, 0.084, 0.035);
  if (
    n === "ram" ||
    n === "kia" ||
    n === "honda" ||
    n === "escalade" ||
    n === "deville"
  )
    bar(dark, 2, 0, badgeY, F - 0.032, badgeW + 0.022, badgeW * 0.71, 0.05);
  badge(n, finish, badgeY, F - 0.065, badgeW);
}
