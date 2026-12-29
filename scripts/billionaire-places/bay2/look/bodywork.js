import { badge } from "./badges.js";
import * as T from "three";
// Side elevations traced by eye from front-quarter and profile references.
// Axes along the car: cowl, A pillar top, roof end, rear glass foot, B pillar,
// roof half width ratio, nose height, belt height, deck height, arch clearance.
const lines = {
  charger: [-1.08, -0.29, 0.73, 1.69, 0.18, 0.766, 0.805, 1.006, 1.024, 0.035],
  f150: [-1.29, -0.61, 0.93, 1.01, -0.04, 0.849, 1.29, 1.345, 1.319, 0.072],
  f250: [-1.35, -0.75, 0.89, 0.97, -0.14, 0.863, 1.406, 1.436, 1.385, 0.09],
  silver: [-1.32, -0.59, 0.95, 1.04, -0.08, 0.832, 1.303, 1.341, 1.35, 0.079],
  colorado: [
    -1.15, -0.42, 0.905, 1.025, 0.02, 0.809, 1.087, 1.173, 1.245, 0.07,
  ],
  ram: [-1.205, -0.47, 0.94, 1.065, 0, 0.811, 1.274, 1.322, 1.311, 0.089],
  tundra: [
    -1.205, -0.547, 0.996, 1.105, 0.018, 0.828, 1.31, 1.348, 1.382, 0.083,
  ],
  malibu: [-1.145, -0.27, 0.627, 1.87, 0.135, 0.736, 0.758, 0.94, 1.026, 0.036],
  honda: [-1.08, -0.32, 2.014, 2.431, 0.135, 0.819, 1.032, 1.155, 1.192, 0.057],
  tesla: [-1.251, -0.225, 0.636, 2.094, 0.14, 0.737, 0.702, 0.915, 0.94, 0.032],
  lambo: [
    -1.354, -0.169, 0.601, 1.556, 0.45, 0.707, 0.528, 0.775, 0.833, 0.025,
  ],
  kia: [-1.006, -0.287, 1.824, 2.277, 0.128, 0.817, 0.987, 1.096, 1.185, 0.047],
  runner: [
    -1.125, -0.526, 1.936, 2.292, 0.02, 0.807, 1.088, 1.163, 1.243, 0.094,
  ],
  deville: [
    -1.113, -0.321, 1.063, 1.798, 0.22, 0.799, 0.904, 0.966, 0.939, 0.052,
  ],
  escalade: [
    -1.18, -0.508, 2.28, 2.573, 0.049, 0.854, 1.267, 1.318, 1.301, 0.064,
  ],
  explorer: [
    -1.037, -0.261, 1.797, 2.331, 0.171, 0.791, 1.068, 1.129, 1.224, 0.053,
  ],
  grandam: [-1.055, -0.33, 0.814, 1.618, 0.15, 0.742, 0.702, 0.89, 0.957, 0.04],
  subaru: [
    -1.153, -0.258, 1.732, 2.255, 0.102, 0.785, 0.932, 1.063, 1.114, 0.07,
  ],
};
export function bodywork(n, k, finish, bar) {
  const [A, B, C, rearGlass, P, taper, nose, belt, deck, gap] = lines[n];
  const { w: W, l: L, roof: H, r: R, f, b } = k;
  const truck = k.tail === "gate",
    suv = k.tail === "lift",
    sport = n === "lambo",
    ev = n === "tesla";
  const mix = T.MathUtils.lerp,
    smooth = T.MathUtils.smoothstep,
    clamp = (x) => Math.min(1, Math.max(0, x));
  const black = "#12161b",
    glass = "#192936",
    chrome = "#aeb7bd",
    white = "#ffffff";
  // Each parametric patch has shared vertices for smooth reflections and a separate damage panel ID.
  function patch(nu, nv, point, dir, c = white, id = 0, part = 0) {
    const v = [],
      ix = [],
      q = new T.BufferGeometry();
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        v.push(...point(i / nu, j / nv));
        if (i && j) {
          const a = j * (nu + 1) + i;
          ix.push(a - nu - 2, a - nu - 1, a, a - nu - 2, a, a - 1);
        }
      }
    q.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    q.setIndex(ix);
    q.computeVertexNormals();
    const normal = q.attributes.normal;
    let dot = 0;
    for (let i = 0; i < normal.count; i++)
      dot +=
        normal.getX(i) * dir[0] +
        normal.getY(i) * dir[1] +
        normal.getZ(i) * dir[2];
    if (dot < 0) {
      q.setIndex(ix.reverse());
      q.computeVertexNormals();
    }
    finish(q, c, id, part);
  }
  const sill = truck
    ? n === "f250"
      ? 0.36
      : 0.308
    : suv
      ? n === "runner"
        ? 0.327
        : 0.233
      : sport
        ? 0.115
        : 0.165;
  const bend = truck ? 0.1 : suv ? 0.19 : sport ? 0.44 : ev ? 0.55 : 0.32;
  const corner = (x) => Math.pow(Math.max(0, Math.abs(x) - 0.54) / 0.46, 2);
  const bumper = (x, rear) =>
    rear ? L - 0.189 * Math.pow(Math.abs(x), 3.8) : -L + bend * corner(x);
  const F = bumper(1, false),
    E = bumper(1, true),
    D = Math.min(rearGlass, E - 0.025);
  const shoulder = (z) =>
    z < A
      ? mix(nose, belt, clamp((z - F) / (A - F)) ** 0.53)
      : mix(belt, deck, clamp((z - A) / (E - A)));
  const near = (z) => Math.min(Math.abs(z - f), Math.abs(z - b));
  const radius = R + gap;
  const arch = (z) => {
    const u = near(z) / radius;
    return u >= 1
      ? sill
      : Math.min(
          shoulder(z) - 0.014,
          R +
            radius * Math.pow(1 - u ** (truck ? 2.65 : 2), truck ? 0.39 : 0.5),
        );
  };
  const flare = (z) => 1 - smooth(near(z), radius * 0.6, radius + 0.24);
  const waist = (z, t) =>
    W *
    (0.933 +
      0.045 * Math.sin(t * Math.PI * 0.87) +
      0.039 * flare(z) +
      0.016 * Math.sin(4 * t * Math.PI) * Math.sin(t * Math.PI) +
      (suv ? 0.027 : truck ? 0.02 : 0.01) * flare(z) * Math.sin(Math.PI * t) +
      0.018 * Math.exp(-(((t - 0.82) / 0.073) ** 2)) -
      0.026 * smooth(t, 0.91, 1));
  const width = (z) => waist(z, 1);
  const sideX = (z, y) => waist(z, clamp((y - sill) / (shoulder(z) - sill)));
  const roof = (z) =>
    H -
    0.041 -
    (truck || suv ? 0.082 : 0.196) * Math.pow((z - (B + C) * 0.5) / (C - B), 2);
  // Ease the sheet metal into the top edge of the windscreen and rear quarter.
  const slope = (z, t) =>
    z +
    0.162 *
      Math.sin(t * Math.PI) *
      ((z - A) / (D - A) - 0.5) *
      (truck ? 0.52 : 1);
  const cabin = (s, z, t) => [
    s * mix(width(z), W * taper, t) + s * 0.022 * Math.sin(t * Math.PI),
    mix(shoulder(z), roof(z), t),
    slope(z, t),
  ];
  for (const s of [-1, 1]) {
    const edge = [F, A, P, sport ? 1.02 : Math.min(b - 0.26, D), E];
    for (let i = 0; i < 4; i++) {
      const part = [s < 0 ? 5 : 6, s < 0 ? 8 : 9, s < 0 ? 10 : 11, 0][i];
      const z0 = edge[i],
        z1 = edge[i + 1];
      // Keep the lip of the arch circular instead of stretching it with the doors.
      const knots = [z0, z1];
      for (const axle of [f, b])
        for (const sign of [-1, 1]) {
          const z = axle + sign * (radius + 0.0001);
          if (z > z0 && z < z1) knots.push(z);
        }
      for (const axle of [f, b])
        for (let j = 0; j <= 28; j++) {
          const z =
            axle + Math.sin((j / 28 - 0.5) * Math.PI) * radius * 0.99999;
          if (z > z0 && z < z1) knots.push(z);
        }
      for (let j = 1; j < 8; j++) knots.push(mix(z0, z1, j / 8));
      knots.sort((x, y) => x - y);
      patch(
        knots.length - 1,
        12,
        (u, t) => {
          const z = knots[Math.round(u * (knots.length - 1))],
            y = mix(arch(z), shoulder(z), t);
          return [s * sideX(z, y), y, z];
        },
        [s, 0, 0],
        white,
        0,
        part,
      );
      if (i > 0 && (!sport || i === 1)) {
        patch(
          1,
          12,
          (u, t) => {
            const z = z0 + u * 0.007,
              y = mix(arch(z), shoulder(z), t);
            return [s * (sideX(z, y) + 0.002), y, z];
          },
          [s, 0, 0],
          "#323338",
          2,
          part,
        );
      }
      if ((i === 1 || i === 2) && (!sport || i === 1)) {
        const z = z1 - 0.15,
          y = shoulder(z) - 0.102;
        finish(
          new T.SphereGeometry(1, 12, 6)
            .scale(0.022, 0.016, 0.088)
            .translate(s * (sideX(z, y) + 0.008), y, z),
          ev ? black : chrome,
          ev ? 2 : 3,
          part,
        );
      }
    }
    for (const axle of [f, b]) {
      for (let step = 0; step < 2; step++)
        patch(
          32,
          2,
          (u, v) => {
            const a = (u - 0.5) * Math.PI,
              z = axle + Math.sin(a) * radius * 0.99999;
            const y = arch(z),
              dz = Math.sin(a) * 0.038 * v,
              dy = Math.cos(a) * 0.038 * v;
            const x = step
              ? sideX(z, y) - v * 0.31
              : sideX(z + dz, y + dy) + 0.006;
            return [s * x, step ? y : y + dy, step ? z : z + dz];
          },
          [s, -0.2, 0],
          step || suv || truck ? black : white,
          step || suv || truck ? 2 : 0,
          axle === f ? (s < 0 ? 5 : 6) : 0,
        );
      for (const j of [-1, 1])
        bar(
          black,
          2,
          s * (W - 0.058),
          (sill + R) / 2,
          axle + j * radius,
          0.1,
          R - sill,
          0.04,
          0,
        );
    }
    bar(
      black,
      2,
      s * (W * 0.929),
      sill,
      (f + b) / 2,
      0.108,
      0.064,
      b - f - 2 * radius,
      0,
    );
    // Full cabin perimeter with raised window seals and distinct A/B/C pillars.
    const pos = (u, t) => mix(mix(A, B, t), mix(D, C, t), u);
    // Recessed backing behind the glazing seals. Do not bridge the actual window with opaque paint.
    const post =
      n === "runner"
        ? 1.29
        : n === "escalade"
          ? 1.37
          : n === "kia"
            ? 1.02
            : n === "subaru"
              ? 1.07
              : 1.14;
    const postWidth = n === "runner" ? 0.257 : n === "honda" ? 0.19 : 0.122;
    if (suv)
      patch(
        4,
        12,
        (u, t) => {
          const p = cabin(s, post + (u - 0.5) * postWidth, t);
          p[0] += s * 0.004;
          return p;
        },
        [s, 0, 0],
        n === "runner" || n === "honda" ? white : black,
        n === "runner" || n === "honda" ? 0 : 2,
      );
    // Bumper return meets the sill along the entire edge, even below the axle.
    for (const end of [F, E])
      patch(
        3,
        12,
        (u, t) => {
          const y = mix(sill, shoulder(end), t);
          return [
            s * (sideX(end, y) - u * 0.065),
            y,
            end + (end === F ? 1 : -1) * u * 0.021,
          ];
        },
        [s, 0, end === F ? -1 : 1],
        white,
        0,
        end === F ? 3 : 4,
      );
    for (const axle of [f, b]) {
      // Dark inner wheel tub, including the vertical sections below the spring line.
      patch(
        32,
        2,
        (u, v) => {
          const z = axle + (2 * u - 1) * radius * 0.99999;
          return [s * (W - 0.252), mix(sill, arch(z) + 0.022, v), z];
        },
        [s, 0, 0],
        black,
        2,
      );
      for (const side of [-1, 1])
        patch(
          2,
          3,
          (u, t) => {
            const z = axle + side * radius,
              y = mix(sill, R + 0.02, t);
            return [s * mix(sideX(z, y), W - 0.252, u), y, z];
          },
          [s, 0, -side],
          black,
          2,
        );
    }
    if (suv || truck) {
      patch(
        26,
        3,
        (u, v) => {
          const z = mix(f + radius, b - radius, u),
            y = sill + v * (n === "subaru" ? 0.183 : 0.092);
          return [s * (sideX(z, y) + 0.012), y, z];
        },
        [s, 0, 0],
        black,
        2,
      );
      if (n === "runner" || n === "escalade" || n === "f250")
        bar(
          "#2a3035",
          2,
          s * W,
          0.289,
          (f + b) / 2,
          0.167,
          0.064,
          b - f - 2 * radius,
          0,
        );
    }
    for (const [lo, hi] of [
      [0, 0.074],
      [0.891, 1],
    ])
      patch(
        26,
        3,
        (u, v) => {
          const t = mix(lo, hi, v);
          return cabin(s, pos(u, t), t);
        },
        [s, 0, 0],
      );
    for (const side of [0, 1])
      patch(
        3,
        10,
        (u, t) =>
          cabin(
            s,
            pos(side, t) + (side ? -1 : 1) * u * (side && suv ? 0.232 : 0.17),
            t,
          ),
        [s, 0, 0],
      );
    for (const z of sport ? [] : [P])
      patch(
        2,
        8,
        (u, t) => cabin(s, z + (u - 0.5) * 0.175, t),
        [s, 0, 0],
        black,
        2,
      );
    for (const u of [-1, 1]) {
      const z = u === -1 ? f + radius + 0.11 : b - radius - 0.11;
      patch(
        2,
        12,
        (a, t) => {
          const zz = z + 0.009 * a,
            y = mix(sill + 0.03, shoulder(zz) - 0.04, t);
          return [s * (sideX(zz, y) + 0.002), y, zz];
        },
        [s, 0, 0],
        black,
        2,
      );
    }
    const divisions = suv ? [A, P, post, D] : sport ? [A, D] : [A, P, D];
    for (let i = 1; i < divisions.length; i++) {
      const part = (s < 0 ? 8 : 9) + (i === 1 ? 0 : 2);
      for (const pad of [0, 0.018])
        patch(
          14,
          9,
          (u, v) => {
            const t = mix(0.063 + pad, 0.903 - pad, v),
              corner = 0.033 * Math.pow(Math.abs(2 * v - 1), 6);
            const left =
              i === 1
                ? mix(A, B, t) + 0.078
                : divisions[i - 1] + (i === 3 ? postWidth * 0.44 : 0.037);
            const right =
              i === divisions.length - 1
                ? mix(D, C, t) - (suv ? 0.173 : 0.107)
                : divisions[i] - (suv && i === 2 ? postWidth * 0.44 : 0.037);
            const z = mix(left + pad + corner, right - pad - corner, u),
              p = cabin(s, z, t);
            p[0] += s * (pad ? 0.009 : 0.005);
            return p;
          },
          [s, 0, 0],
          pad ? glass : black,
          1,
          part,
        );
    }
    patch(
      24,
      1,
      (u, v) => {
        const p = cabin(
          s,
          pos(0.044 + 0.89 * u, 0.045 + v * 0.022),
          0.045 + v * 0.022,
        );
        p[0] += s * 0.009;
        return p;
      },
      [s, 0, 0],
      sport || ev ? black : chrome,
      sport || ev ? 2 : 3,
    );
    const y = belt + 0.078,
      z = A + 0.195;
    bar(
      black,
      2,
      s * W * 0.971,
      y - 0.031,
      z,
      0.19,
      0.046,
      0.081,
      s < 0 ? 1 : 2,
    );
    finish(
      new T.SphereGeometry(1, 14, 8)
        .scale(0.124, 0.066, 0.083)
        .translate(s * W * 1.064, y, z),
      white,
      0,
      s < 0 ? 1 : 2,
    );
    finish(
      new T.SphereGeometry(1, 12, 6)
        .scale(0.098, 0.05, 0.01)
        .translate(s * W * 1.064, y, z + 0.056),
      glass,
      1,
      s < 0 ? 1 : 2,
    );
  }
  // A continuous shoulder line ties the hood, glass and luggage deck together.
  function crown(z, x) {
    return (
      (1 - x * x) *
      (0.038 + 0.017 * Math.exp(-((Math.abs(x) - 0.63) ** 2) / 0.014))
    );
  }
  function deckPoint(z, x) {
    return [width(z) * x, shoulder(z) + crown(z, x), z];
  }
  for (const rear of [false, true]) {
    const start = rear ? D : A,
      end = rear ? E : F;
    const edge = (x) => bumper(x, rear);
    if (!rear || !truck)
      patch(
        24,
        10,
        (u, v) => {
          const x = 2 * u - 1,
            z = mix(start, end, v),
            p = deckPoint(z, x);
          p[2] += v * (edge(x) - end);
          if (!rear && (truck || suv)) {
            const ridge =
              n === "runner"
                ? 0.54
                : n === "ram"
                  ? 0.44
                  : n === "tundra"
                    ? 0.71
                    : 0.64;
            p[1] +=
              (truck ? 0.046 : 0.029) *
              Math.sin(Math.PI * v) *
              (1 - x * x) *
              Math.exp(-(((Math.abs(x) - ridge) / 0.147) ** 2));
          }
          if (!rear)
            p[1] +=
              (sport ? 0.08 : 0.025) *
              Math.sin(Math.PI * v) *
              Math.sin(Math.PI * x) ** 2;
          return p;
        },
        [0, 1, 0],
        white,
        0,
        rear ? 12 : 7,
      );
    // Bowed front and rear panels. The lamp lenses wrap round the corner.
    patch(
      32,
      12,
      (u, t) => {
        const x = 2 * u - 1,
          y = mix(sill, shoulder(end) + crown(end, x), t);
        return [
          x * sideX(end, y),
          y,
          edge(x) +
            (rear ? -1 : 1) *
              ((0.038 * (1 - t) ** 3 + 0.019 * Math.sin(t * 2 * Math.PI)) *
                (1 - x ** 8)),
        ];
      },
      [0, 0, rear ? 1 : -1],
      white,
      0,
      rear ? 4 : 3,
    );
    const lower = rear ? D : A,
      upper = rear ? C : B;
    const wind = (x, v) => {
      const z = mix(lower, upper, v),
        p = cabin(x, z, v);
      p[1] += mix(crown(z, x), 0.041 * (1 - x * x), v);
      p[2] += (rear ? 1 : -1) * 0.082 * Math.sin(Math.PI * v) * (1 - x * x);
      return p;
    };
    for (const side of [0, 1]) {
      patch(
        20,
        2,
        (u, v) => wind(u * 2 - 1, side + (side ? -1 : 1) * v * 0.04),
        [0, 0.2, rear ? 1 : -1],
      );
      patch(2, 10, (u, v) => wind((side ? 1 : -1) * (1 - u * 0.117), v), [
        0,
        0.2,
        rear ? 1 : -1,
      ]);
    }
    for (const inset of [0.025, 0.049]) {
      patch(
        22,
        10,
        (u, v) => {
          const t = mix(inset, 1 - inset, v),
            x =
              (2 * u - 1) *
              (1 - inset - 0.038 - 0.032 * Math.pow(Math.abs(2 * v - 1), 8));
          const p = wind(x, t);
          p[1] += inset * 0.15;
          p[2] += (rear ? 1 : -1) * inset * 0.18;
          return p;
        },
        [0, 0.2, rear ? 1 : -1],
        inset < 0.03 ? black : glass,
        1,
      );
    }
  }
  patch(
    18,
    12,
    (u, t) => {
      const x = 2 * u - 1,
        z = mix(B, C, t);
      return [W * x * taper, roof(z) + 0.041 * (1 - x * x), z];
    },
    [0, 1, 0],
    ev ? glass : white,
    ev ? 1 : 0,
  );
  if (truck) {
    for (const s of [-1, 1]) {
      patch(
        3,
        12,
        (u, t) => {
          const z = mix(D, E, t);
          return [s * (width(z) - 0.136 * u), shoulder(z), z];
        },
        [0, 1, 0],
        black,
        2,
      );
      patch(
        1,
        10,
        (u, t) => {
          const z = mix(D, E, t);
          return [s * (width(z) - 0.136), mix(0.83, shoulder(z), u), z];
        },
        [-s, 0, 0],
        black,
        2,
      );
    }
    bar(black, 2, 0, 0.805, (L + D) / 2, W * 1.78, 0.06, L - D, 0);
    for (let j = -7; j <= 7; j++)
      bar(
        "#35393c",
        2,
        j * 0.1,
        0.842,
        (L + D) / 2,
        0.039,
        0.018,
        L - D - 0.08,
        0,
      );
    bar(black, 2, 0, 1.04, D + 0.016, W * 1.62, 0.49, 0.045, 0);
    bar(black, 2, 0, 1.04, L - 0.136, W * 1.68, 0.49, 0.06, 12);
    patch(
      16,
      2,
      (u, t) => {
        const x = 2 * u - 1;
        return [x * width(E), deck + 0.004, mix(L - 0.175, bumper(x, true), t)];
      },
      [0, 1, 0],
      black,
      2,
      12,
    );
  }
  // Reflectors and moulded back bumper. The registration recess follows the trunk lid.
  if (n === "charger" || ev) {
    for (const t of ev ? [0] : [-1, 1]) {
      patch(
        36,
        2,
        (u, v) => {
          const x = u * 1.74 - 0.87;
          return [
            x * W,
            deck - 0.12 + t * 0.048 + v * 0.017,
            bumper(x, true) + 0.033,
          ];
        },
        [0, 0, 1],
        ev ? chrome : "#dc1218",
        ev ? 3 : 5,
        12,
      );
    }
  }
  if (sport)
    for (const s of [-1, 1]) {
      patch(
        8,
        5,
        (u, t) => {
          const z = 0.391 + u * 0.38 + t * 0.117,
            y = 0.207 + t * 0.31 * (0.28 + 0.72 * u);
          return [s * (sideX(z, y) + 0.008), y, z];
        },
        [s, 0, 0],
        black,
        2,
      );
    }
  const led = "#b7151a",
    y =
      deck -
      (truck
        ? 0.25
        : ["kia", "escalade", "runner", "deville"].includes(n)
          ? 0.21
          : 0.121);
  for (const s of [-1, 1]) {
    const high = ["kia", "escalade", "runner", "deville"].includes(n);
    const start = truck ? 0.708 : high ? 0.74 : ev ? 0.347 : 0.45;
    for (const t of [0, 1, 2]) {
      patch(
        14,
        4,
        (u, v) => {
          const x = mix(start, 0.974, u);
          const h = truck ? 0.404 : high ? 0.31 : 0.124;
          const row =
            t === 2 ? 0.37 + v * 0.165 : 0.5 + (v - 0.5) * (t ? 0.77 : 1);
          return [
            s * x * W * 0.973,
            y + (row - 0.5) * h + 0.032 * u,
            bumper(x, true) + 0.021 + t * 0.004,
          ];
        },
        [0, 0, 1],
        t === 0 ? black : t === 1 ? led : "#ff795b",
        t ? 5 : 2,
        4,
      );
    }
  }
  // Rear nameplate and trim, below the rear glass and above the plate.
  const emblemY = deck - (truck ? 0.174 : 0.088);
  const band = truck ? deck - 0.338 : deck - 0.193;
  const span = n === "runner" ? 0.551 : truck ? 0.72 : 0.467;
  bar("#20252a", 2, 0, band, L + 0.012, span + 0.091, 0.094, 0.052, 12);
  badge(n, finish, band, L + 0.042, span, true, true, 0.111);
  badge(n, finish, emblemY, L + 0.041, truck ? 0.194 : 0.139, true);
  const plateY = truck ? deck - 0.555 : deck - 0.36;
  bar(black, 2, 0, plateY, L + 0.011, 0.371, 0.19, 0.031, 12);
  bar("#e4e1cc", 7, 0, plateY, L + 0.029, 0.323, 0.156, 0.01, 12);
  bar("#234478", 7, 0, plateY + 0.061, L + 0.036, 0.323, 0.021, 0.004, 12);
  for (let i = 0; i < 6; i++)
    bar(
      "#293243",
      7,
      (i - 2.5) * 0.04,
      plateY - 0.009,
      L + 0.036,
      0.017,
      0.054,
      0.005,
      12,
    );
  for (const rear of [false, true]) {
    patch(
      32,
      4,
      (u, t) => {
        const x = u * 2 - 1;
        return [
          x * W * 0.95,
          sill + 0.015 + 0.083 * t,
          bumper(x, rear) + (rear ? 1 : -1) * 0.015 * Math.sin(Math.PI * t),
        ];
      },
      [0, 0, rear ? 1 : -1],
      black,
      2,
      rear ? 4 : 3,
    );
  }
  patch(
    36,
    4,
    (u, t) => {
      const x = 2 * u - 1;
      return [
        x * W * 0.97,
        sill + 0.06 + t * (truck ? 0.173 : 0.096),
        bumper(x, true) + 0.025 + 0.026 * Math.sin(Math.PI * t),
      ];
    },
    [0, 0, 1],
    truck ? chrome : black,
    truck ? 3 : 2,
    4,
  );
  bar(black, 2, 0, sill + 0.032, 0, W * 1.46, 0.065, 2 * L - 0.36, 0);
  if (suv) {
    const spoiler = new T.BoxGeometry(1.66, 0.048, 0.174)
      .rotateX(0.14)
      .translate(0, H - 0.062, C + 0.052);
    finish(spoiler, white, 0, 12);
  }
  if (n === "charger" || n === "deville" || ev) {
    for (const s of [-1, 1])
      patch(
        12,
        2,
        (u, t) => {
          const z = mix(F + 0.14, A - 0.02, u),
            x = s * (0.5 + 0.05 * t + 0.096 * u),
            p = deckPoint(z, x);
          p[1] += 0.012 + 0.018 * Math.sin(Math.PI * u);
          p[2] += ((A - z) / (A - F)) * (bumper(x, false) - F);
          return p;
        },
        [0, 1, 0],
        white,
        0,
        7,
      );
  }
  if (sport)
    for (let i = 0; i < 5; i++)
      bar(black, 2, 0, deck + 0.052, 1.659 + 0.081 * i, 0.94, 0.02, 0.051, 12);
}
