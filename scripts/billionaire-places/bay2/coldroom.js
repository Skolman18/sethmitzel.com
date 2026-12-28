import * as T from "three";
import { beers, packSize } from "./beer.js";
// Local store coordinates. The doorway faces the cross aisle, clear of the end of the checkout.
export function coldRoom(G, box, block, sign, put, add) {
  const steel = "#232931",
    ice = "#dce9f1",
    yellow = "#ffbf0c",
    center = -5.62;
  box("#282b2d", 10.54, 0, center, 5.82, 0.009, 5.16);
  box("#171d26", 10.54, 3.27, center, 5.84, 0.11, 5.35);
  for (const z of [-8.35, -3.36]) {
    box(steel, 10.55, 0, z, 5.88, 3.29, 0.13);
    block(10.55, z, 5.88, 0.13);
    box("#606973", 10.55, 2.42, z, 5.9, 0.84, 0.145);
    box(yellow, 10.55, 2.35, z, 5.9, 0.075, 0.16);
  }
  box(steel, 13.43, 0, -5.87, 0.13, 3.29, 5.03);
  box(yellow, 13.43, 2.35, -5.87, 0.18, 0.075, 5.03);
  for (const [z, len] of [
    [-7.46, 1.82],
    [-4.01, 1.36],
  ]) {
    box("#805937", 7.63, 0, z, 0.14, 3.36, len);
    block(7.63, z, 0.14, len);
    for (let i = 0; i < 17; i++)
      box("#a87952", 7.55, i * 0.195, z, 0.03, 0.188, len);
  }
  box("#8d6749", 7.63, 2.42, center, 0.18, 0.97, 2.08);
  sign("BEERTOPIA", 7.513, 2.73, center, 2.56, 0.45, {
    bg: "#0f2857",
    col: yellow,
    ry: -Math.PI / 2,
  });
  sign("Spirit Shop", 7.51, 3.14, center, 2.1, 0.32, {
    font: "Georgia",
    ry: -Math.PI / 2,
  });
  sign("EXIT", 7.74, 2.62, center, 0.6, 0.23, {
    bg: "#186541",
    ry: Math.PI / 2,
  });
  const sliders = [];
  for (const dir of [-1, 1]) {
    const g = new T.Group();
    g.userData.move = 1;
    G.add(g);
    const part = (w, h, d, y, z, m) => {
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m);
      mesh.position.set(0, y, z);
      g.add(mesh);
    };
    const frame = new T.MeshStandardMaterial({ color: 0x252b33 });
    part(
      0.018,
      2.31,
      0.9,
      1.22,
      0,
      new T.MeshStandardMaterial({
        color: 0xc0deed,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    );
    for (const t of [-1, 1]) {
      part(0.063, 2.42, 0.052, 1.21, t * 0.437, frame);
      part(0.063, 0.08, 0.89, 1.21 + t * 1.17, 0, frame);
    }
    part(
      0.065,
      0.055,
      0.89,
      1,
      0,
      new T.MeshBasicMaterial({ color: 0xffbf18 }),
    );
    sliders.push([g, dir]);
  }
  for (const z of [-6.98, -4.58]) {
    box("#b0bbce", 10.48, 3.15, z, 4.58, 0.085, 0.178);
    add("lamp", new T.BoxGeometry(4.5, 0.022, 0.115).translate(10.48, 3.14, z));
  }
  sign("28°    ICE COLD", 10.48, 2.838, -8.255, 3.9, 0.45, {
    font: "Georgia",
    col: "#f1f7ff",
  });
  sign("GET IN THE COLD ZONE", 10.5, 2.845, -3.45, 4.75, 0.54, {
    ry: Math.PI,
    bg: "#17568b",
  });
  box("#bac2cb", 13.09, 2.405, -5.85, 0.53, 0.759, 2.42);
  const grill = new T.MeshStandardMaterial({
    color: 0x32383e,
    metalness: 0.48,
  });
  for (const z of [-6.61, -5.85, -5.09]) {
    const grillPart = (geom, offset) => {
      const m = new T.Mesh(geom, grill);
      m.rotation.y = -Math.PI / 2;
      m.position.set(12.79 - offset, 2.79, z);
      G.add(m);
    };
    grillPart(new T.CircleGeometry(0.34, 36), 0);
    for (let i = 1; i <= 8; i++)
      grillPart(new T.TorusGeometry(0.041 * i, 0.005, 4, 36), 0.026);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      box(
        "#747c86",
        12.78,
        2.755 + 0.157 * Math.sin(a),
        z + 0.157 * Math.cos(a),
        0.018,
        0.065,
        0.26,
      )
        .translate(
          -12.78,
          -(2.788 + 0.157 * Math.sin(a)),
          -(z + 0.157 * Math.cos(a)),
        )
        .rotateX(-a + 0.4)
        .translate(12.78, 2.788 + 0.157 * Math.sin(a), z + 0.157 * Math.cos(a));
    }
  }
  const groups = [[], [], []];
  beers.forEach((a, k) =>
    groups[k >= 62 ? 1 : k < 11 || k >= 57 ? 0 : k < 31 ? 1 : 2].push(k + 75),
  );
  groups[1].unshift(...groups[1].splice(20));
  // Stack packs on deep shelves, with the short side of the case facing the wall.
  const zones = [];
  for (let wall = 0; wall < 3; wall++) {
    const ids = groups[wall],
      side = wall === 1,
      angle = [0, -Math.PI / 2, Math.PI][wall],
      length = side ? 3.84 : 4.95;
    const xy = (t, f) =>
      side
        ? [13.08 - f, -5.86 + t]
        : [10.31 + (wall ? -t : t), wall ? -3.72 - f : -7.99 + f];
    const part = (t, y, f, w, h, d, c) => {
      const [x, z] = xy(t, f);
      box(c, x, y, z, w, h, d, angle);
    };
    const [x, z] = xy(0, 0);
    block(x, z, side ? 0.55 : length, side ? length : 0.55);
    zones.push({
      ids,
      cold: true,
      title: ["DOMESTIC & IMPORTED", "SINGLES, HARD TEA & SELTZERS", "CRAFT & SIX-PACKS"][
        wall
      ],
    });
    for (let j = 0; j <= 4; j++)
      part((j / 4 - 0.5) * length, 0.01, 0.244, 0.036, 2.24, 0.046, steel);
    for (let row = 0; row < 6; row++) {
      const y = 0.135 + 0.363 * row;
      part(0, y - 0.035, 0, length, 0.032, 0.532, "#555e65");
      part(0, y - 0.059, 0.257, length, 0.057, 0.023, steel);
      const bays = wall === 0 ? 4 : 5;
      for (let col = 0; col < bays; col++) {
        const i = ids[(row * bays + col) % ids.length],
          { w, h, d } = packSize(i),
          l = length / bays,
          mid = (col - (bays - 1) / 2) * l;
        const [sx, sz] = xy(mid, 0.273);
        sign(
          "$" + (beers[i - 75][1] / 100).toFixed(2),
          sx,
          y - 0.033,
          sz,
          0.147,
          0.05,
          { bg: "#fffbe9", col: "#13202c", ry: angle },
        );
        const n = Math.floor((l - 0.036) / (w + 0.007));
        for (let k = 0; k < n; k++)
          for (let a = 0; a < (d < 0.19 ? 2 : 1); a++) {
            const [px, pz] = xy(
              mid + (k - (n - 1) / 2) * (w + 0.007),
              0.216 - d / 2 - a * (d + 0.006),
            );
            put(i, px, y, pz, angle);
            if (h < 0.17) put(i, px, y + h + 0.001, pz, angle);
          }
      }
    }
  }
  let fraction = 0;
  return (u, v, dt) => {
    const near = Math.abs(u - 7.63) < 1.72 && Math.abs(v - center) < 1.29;
    fraction += (Number(near) - fraction) * Math.min(1, dt * 10);
    for (const [g, d] of sliders) {
      g.position.set(7.65, 0, center + d * (0.46 + 0.92 * fraction));
      g.updateMatrix();
    }
    if (u < 7.78 || v < -8.31 || v > -3.4) return null;
    return zones[u > 11.65 ? 1 : v < -5.78 ? 0 : 2];
  };
}
