import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// Wheelbase, front overhang, windscreen rake adjustment, rear pillar adjustment,
// upper cabin width factor and hood crown offset, in metres except the width factor.
// Profiles approximate the selected trims. Keep the panel animation pivots in the same space.
const profiles = {
  cyber: [3.635, 0.935, 0, 0, 1, 0],
  charger: [3.052, 0.96, 0.05, -0.09, 0.99, 0.026],
  f150: [3.694, 0.96, -0.045, 0.06, 1, 0.035],
  f250: [4.064, 0.98, -0.1, -0.015, 1.025, 0.066],
  silver: [3.744, 0.97, -0.075, 0.075, 1.013, 0.048],
  colorado: [3.337, 0.88, 0.065, -0.055, 0.974, -0.033],
  malibu: [2.83, 0.99, 0.1, -0.13, 0.959, -0.032],
  honda: [2.891, 0.98, -0.12, 0.17, 1.027, 0.05],
  tesla: [2.96, 0.96, 0.04, -0.16, 0.966, -0.057],
  lambo: [2.62, 1.01, -0.105, -0.09, 0.94, -0.063],
  kia: [2.815, 0.93, -0.045, 0.08, 1.012, 0.018],
  tundra: [3.701, 1.01, 0.06, 0.015, 0.977, 0.057],
  runner: [2.85, 0.95, -0.088, 0.08, 1.015, 0.041],
  deville: [2.934, 1.046, -0.1, 0.07, 1.01, 0.022],
  escalade: [3.071, 0.975, -0.14, 0.135, 1.029, 0.078],
  explorer: [3.025, 0.88, 0.09, -0.165, 0.981, -0.038],
  grandam: [2.72, 0.99, 0.08, -0.025, 0.986, -0.048],
  ram: [3.672, 0.98, 0.11, 0.02, 0.97, 0.067],
  subaru: [2.745, 0.98, 0.12, -0.11, 0.975, -0.052],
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
  return shift;
}
export function sculpt(body, k, n, shift) {
  const [, , front, rear, taper, crown] = profiles[n],
    { position: p, id } = body.attributes;
  const smooth = T.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      v = y / k.roof;
    let vScaled = y,
      z = shift(p.getZ(i));
    // Recess the donor's grille and lamp inserts inside the new nose.
    if (id.getX(i) === 5) {
      if (k.tail === "gate") vScaled = y * 0.916;
      z -= 0.075 * Math.pow(Math.abs(x) / k.w, 2);
    }
    if (z < -k.l + 0.08 && [2, 6].includes(id.getX(i)))
      z = Math.max(z, -k.l + 0.065);
    const roof = smooth(v, 0.66, 0.99),
      hood = smooth(v, 0.29, 0.64) * (1 - smooth(z, -k.l + 0.43, -0.66));
    p.setXYZ(
      i,
      x * (1 + (taper - 1) * roof),
      vScaled + crown * hood * (1 - 0.65 * (x / k.w) ** 2),
      z + roof * T.MathUtils.lerp(front, rear, smooth(z, -0.47, 0.84)),
    );
  }
  body.computeVertexNormals();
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
  runner: [1.09, 0.411, 0.305, 1.28, 0.045, 5, 0.061, 0.23],
  honda: [1.17, 0.48, 0.227, 0.79, 0.061, 4, 0.024, 0.22],
  kia: [1.27, 0.473, 0.188, 0.9, 0.03, 3, 0.018, 0.49],
  explorer: [1.16, 0.469, 0.185, 0.82, 0.046, 4, 0.036, 0.31],
  escalade: [1.34, 0.47, 0.32, 0.86, 0.068, 7, 0.005, 0.16],
  subaru: [1.03, 0.443, 0.19, 0.74, 0.05, 3, 0.034, 0.34],
  charger: [1.52, 0.494, 0.119, 1.03, 0.04, 1, 0.026, 0.56],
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
      lamp(v - 0.03, y + rise + t * 0.3, v - 0.056, bottom, 0.032);
      if (!["escalade", "kia"].includes(n))
        lamp(v - 0.056, bottom, u + 0.035, bottom, 0.031);
      if (n === "f250" || n === "kia")
        lamp(u + 0.046, y + t * 0.24, u + 0.046, bottom + 0.04);
    }
    if (n === "charger" || n === "tesla")
      lamp(u + 0.022, y + t * 0.3, u + 0.11, y - 0.035);
    if (n === "charger")
      stripe(red, 5, s * 0.83, 0.823, s * 0.83, 0.944, 0.032, L + 0.018, 12);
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
  const Z = F - 0.054;
  const mark = (a, b, c, d, w = 0.012, col = silver) =>
    stripe(col, 7, a, M + b, c, M + d, w, Z);
  const oval = (color) => {
    disc(silver, 3, 0, M, 0.112, 0.052, F - 0.027);
    disc(color, 7, 0, M, 0.099, 0.043, F - 0.035);
  };
  if (["f150", "f250", "explorer"].includes(n)) {
    oval("#103a76");
    for (const [a, b, c, d] of [
      [0.066, 0.023, 0.016, 0.023],
      [0.041, 0.026, 0.057, -0.025],
      [0.057, 0.002, 0.028, 0.002],
      [0.022, -0.013, -0.04, -0.013],
      [-0.035, -0.018, -0.05, 0.026],
    ])
      mark(a, b, c, d, 0.006, ice);
  } else if (["silver", "colorado", "malibu"].includes(n)) {
    const y = M + (n === "malibu" ? h * 0.47 : 0);
    panel(
      gold,
      7,
      [
        [-0.145, y + 0.023],
        [-0.052, y + 0.023],
        [-0.052, y + 0.05],
        [0.052, y + 0.05],
        [0.052, y + 0.023],
        [0.144, y + 0.023],
        [0.123, y - 0.022],
        [0.052, y - 0.022],
        [0.052, y - 0.05],
        [-0.052, y - 0.05],
        [-0.052, y - 0.022],
        [-0.166, y - 0.022],
      ],
      Z,
      0.058,
    );
  } else if (["runner", "tundra"].includes(n)) {
    oval(dark);
    for (const [y, a, b] of [
      [0, 0.026, 0.042],
      [0.022, 0.082, 0.02],
    ])
      finish(
        new T.TorusGeometry(1, 0.105, 5, 22)
          .scale(a, b, 0.035)
          .translate(0, M + y, Z),
        silver,
        3,
        3,
      );
  } else if (n === "honda") {
    for (const s of [-1, 1]) {
      mark(0.077 * s, 0.064, 0.065 * s, -0.06);
      mark(0.041 * s, 0.05, 0.031 * s, -0.048, 0.019);
    }
    for (const p of [-0.06, 0.064, 0])
      mark(p ? -0.07 : -0.035, p, p ? 0.07 : 0.035, p);
  } else if (n === "tesla") {
    mark(-0.077, 0.032, 0, 0.046);
    mark(0, 0.046, 0.077, 0.032);
    mark(0, 0.04, 0, -0.054, 0.018);
    mark(-0.04, 0.021, 0.04, 0.021);
  } else if (n === "charger") {
    for (let i of [0.32, 0.35]) mark(-i, 0, -i - 0.033, 0.055, 0.018, red);
  } else if (n === "kia") {
    for (const pts of [
      [0.1, 0.025, 0.1, -0.025],
      [0.1, -0.025, 0.014, 0.025],
      [0.014, 0.025, 0.014, -0.025],
      [0.014, -0.025, -0.088, 0.025],
      [-0.088, 0.025, -0.044, -0.028],
    ])
      mark(...pts);
  } else if (n === "subaru") {
    oval("#113e82");
    for (let j = 0; j < 6; j++)
      disc(
        ice,
        7,
        0.052 - j * 0.021,
        M + (j % 2 ? 0.014 : -0.012),
        j ? 0.009 : 0.021,
        0.007,
        Z,
      );
  } else if (n === "grandam") {
    bar("#ffffff", 0, 0, M, F - 0.024, 0.07, h + 0.06, 0.061);
    panel(
      red,
      7,
      [
        [-0.023, M + 0.048],
        [0.023, M + 0.048],
        [0, M - 0.042],
      ],
      Z,
      0.024,
    );
  } else {
    const a = n === "lambo" ? 0.042 : 0.091;
    panel(
      n === "lambo" ? gold : silver,
      7,
      [
        [-a, M + 0.055],
        [a, M + 0.055],
        [a * 0.8, M - 0.03],
        [0, M - 0.064],
        [-a * 0.8, M - 0.03],
      ],
      Z,
      0.057,
    );
    if (n === "deville" || n === "escalade")
      for (const [i, c] of [gold, red, dark].entries())
        mark(
          -0.067 + i * 0.01,
          0.034 - 0.028 * i,
          0.067 - i * 0.01,
          0.034 - 0.028 * i,
          0.022,
          c,
        );
    else mark(-a * 0.7, 0.024, a * 0.7, 0.024, 0.034, dark);
  }
}
