import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Distances in millimetres. Stable seed keeps each layer identical on the board and in hand.
export const subInfo = (id) =>
  id < 0 ? { sub: true, drink: false, w: 0.094, d: 0.095, h: 0.224 } : null;
export function sandwich(id) {
  const hot = id <= -5,
    turkey = id === -3 || id === -4,
    way = -id % 2 === 1;
  let seed = 938;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const groups = [];
  let pieces = [];
  function piece(q, c, noise = 0.08) {
    q.deleteAttribute("uv");
    const p = q.attributes.position,
      colors = new Float32Array(3 * p.count),
      base = new T.Color(c);
    for (let i = 0; i < p.count; i++)
      base
        .clone()
        .multiplyScalar(1 + noise * (rand() - 0.5))
        .toArray(colors, 3 * i);
    q.setAttribute("color", new T.BufferAttribute(colors, 3));
    pieces.push(q);
    return q;
  }
  function layer(r = 0.74) {
    if (!pieces.length) return;
    const mesh = new T.Mesh(
      mergeGeometries(pieces),
      new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        roughness: r,
      }),
    );
    mesh.scale.setScalar(0.001);
    groups.push(mesh);
    pieces = [];
  }
  function blob(x, y, z, w, h, d, c) {
    return piece(
      new T.SphereGeometry(1, 8, 6).scale(w, h, d).translate(x, y, z),
      c,
    );
  }
  const TAU = 2 * Math.PI;
  function bread(top) {
    const y = top ? (way ? 75 : 52) : 27;
    const q = new T.SphereGeometry(1, 132, 68),
      p = q.attributes.position;
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i) * (top ? 1 : -1),
        w = p.getZ(i);
      const x = 85 * Math.tanh(u * 2.25) + 39 * u,
        z = w * 47 * (1 + 0.016 * Math.sin(x * 0.2));
      const groove =
        Math.pow(Math.max(0, Math.cos(0.098 * (x + z * 0.42))), 13) *
        Math.max(v, 0);
      const rough = rand() - 0.5;
      const loft = Math.max(0, v) ** 0.69;
      p.setXYZ(
        i,
        x,
        y +
          (top ? 1 : -1) *
            (loft * (top ? 35 : 24) -
              groove * 5.5 +
              rough * 0.98 +
              Math.sin(x * 0.09) * loft),
        z + rough * 0.74,
      );
      const c = new T.Color(v < 0 ? "#fff0cb" : top ? "#98400f" : "#bf712e");
      if (v >= 0)
        c.lerp(
          new T.Color("#ecaa58"),
          0.16 +
            0.49 * (1 - v) +
            0.32 * groove +
            0.065 * Math.cos(x * 0.19 + z * 0.12),
        );
      c.multiplyScalar(1 + rough * 0.37).toArray(colors, i * 3);
    }
    q.computeVertexNormals();
    piece(q, "white");
    q.setAttribute("color", new T.BufferAttribute(colors, 3));
    // Scattered flour, blistering and toast flecks on the crust.
    for (let i = 0; i < 330; i++) {
      const j = Math.floor(rand() * p.count);
      if ((p.getY(j) - y) * (top ? 1 : -1) < 2) continue;
      blob(
        p.getX(j),
        p.getY(j),
        p.getZ(j),
        0.45 + rand(),
        0.38,
        0.68,
        rand() < 0.6 ? "#efb767" : "#944313",
      );
    }
    layer();
  }
  function slice(x, y, z, r, col, fold, phase) {
    const q = new T.RingGeometry(0.01, r, 44, 13),
      p = q.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        t = Math.hypot(a, b) / r;
      const ripple =
        fold *
        (0.43 * Math.sin(a * 0.126 + phase) +
          0.29 * Math.cos(b * 0.19 + phase) +
          0.27 * Math.sin(b * 0.24 + a * 0.15) * t);
      p.setXYZ(
        i,
        x + a * 0.84,
        y + ripple + 2 * t * t,
        z + b + 1.4 * Math.sin(a * 0.33 + phase),
      );
    }
    q.computeVertexNormals();
    piece(q, col, 0.24);
  }
  bread(false);
  for (let i = 0; i < 6; i++) slice(-90 + 36 * i, 31, 0, 44, "#ffe9b2", 4, i);
  layer();
  if (hot) {
    for (let i = 0; i < 165; i++)
      blob(
        rand() * 184 - 92,
        36 + rand() * 13,
        rand() * 81 - 40,
        10 + rand() * 9,
        4,
        5,
        ["#69311e", "#9a5630", "#542b1c", "#cf9156"][i % 4],
      );
    for (let i = 0; i < 24; i++)
      slice(
        -89 + rand() * 178,
        49,
        rand() * 64 - 32,
        13,
        i % 2 ? "#849731" : "#d34322",
        5,
        i,
      );
  } else {
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 9; i++) {
        const x = -92 + i * 23 + rand() * 4,
          y = 35 + row * 6,
          z = rand() * 13 - 6;
        const c = (
          turkey
            ? ["#e4b49d", "#f1cfb8", "#edbfaa"]
            : ["#c15444", "#ed9e91", "#a53728"]
        )[row];
        slice(x, y, z, 43, c, 9, i * 0.9 + row);
        if (!turkey)
          for (let j = 0; j < 17; j++)
            blob(
              x + rand() * 30 - 15,
              y + 3,
              z + rand() * 79 - 39,
              1.3,
              0.72,
              1.6,
              "#f7bcb1",
            );
      }
  }
  layer(0.48);
  if (way) {
    for (let i = 0; i < 20; i++) {
      const q = new T.TorusGeometry(
        16 + rand() * 14,
        1.48,
        6,
        30,
        3 + rand() * 3,
      )
        .rotateZ(rand() * 6)
        .rotateX(1.54 + rand() * 0.28)
        .translate(rand() * 177 - 88, 54, rand() * 47 - 23);
      piece(q, i % 3 ? "#fff4d8" : "#d9aac2");
    }
    layer(0.39);
    for (let i = 0; i < 345; i++) {
      const q = new T.PlaneGeometry(14 + rand() * 24, 2 + rand() * 5, 10, 2),
        p = q.attributes.position;
      for (let j = 0; j < p.count; j++)
        p.setZ(j, 2 * Math.sin(p.getX(j) * 0.36 + i) + rand());
      q.computeVertexNormals();
      q.rotateX(rand() * 3)
        .rotateY(rand() * 3)
        .rotateZ(rand() - 0.5)
        .translate(rand() * 191 - 95, 56 + rand() * 10, rand() * 98 - 49);
      piece(
        q,
        ["#adc55e", "#d5db8e", "#ecedbd", "#81aa42", "#c3d072"][i % 5],
        0.3,
      );
    }
    layer();
    for (let i = 0; i < 6; i++) {
      const x = -88 + i * 35,
        z = i % 2 ? 15 : -15;
      piece(
        new T.CylinderGeometry(32, 32, 5, 40).translate(x, 69, z),
        "#d63619",
      );
      blob(x, 72, z, 27, 1, 27, "#f76643");
      for (let j = 0; j < 14; j++)
        blob(
          x + 18 * Math.cos(j * 1.8),
          73,
          z + 18 * Math.sin(j * 1.8),
          1.6,
          1,
          1,
          "#f1bb64",
        );
    }
    for (let i = 0; i < 180; i++)
      blob(
        rand() * 205 - 102,
        71 + rand() * 3,
        rand() * 95 - 47,
        0.85,
        0.6,
        1.1,
        i % 2 ? "#55532c" : "#524224",
      );
    layer(0.32);
  }
  bread(true);
  return groups;
}
