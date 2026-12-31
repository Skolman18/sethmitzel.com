import { badge } from "./badges.js";
import { bodywork } from "./bodywork.js";
import { anchor, fascia } from "./coachwork.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
// Key, garage label, shared chassis, relative frequency, length, width, height.
// Coordinates in metres, with the nose at -Z. Dimensions also drive wheel and damage anchors.
const specs = [
  ["cyber", "Tesla Cybertruck", "hd", 21, 5.68, 2.03, 1.79],
  ["charger", "Dodge Charger", "muscle", 48, 5.04, 1.91, 1.47],
  ["f150", "Ford F-150", "hd", 106, 5.89, 2.03, 1.94],
  ["f250", "Ford F-250", "hd", 55, 6.18, 2.03, 2.06],
  ["silver", "Chevrolet Silverado", "hd", 96, 5.89, 2.06, 1.92],
  ["colorado", "Chevrolet Colorado", "hd", 48, 5.41, 1.9, 1.8],
  ["malibu", "Chevrolet Malibu", "compact", 68, 4.93, 1.85, 1.46],
  ["honda", "2005 Honda Pilot", "cross", 65, 4.7752, 1.9634, 1.821],
  ["tesla", "Tesla Model S Plaid", "ev", 22, 5.02, 1.99, 1.43],
  ["lambo", "Lamborghini Huracán", "exotic", 3, 4.52, 1.93, 1.17],
  ["kia", "Kia Sorento", "cross", 60, 4.81, 1.9, 1.7],
  ["tundra", "Toyota Tundra", "hd", 56, 5.93, 2.04, 1.98],
  ["runner", "Toyota 4Runner", "big", 68, 4.86, 1.93, 1.85],
  ["deville", "Cadillac DeVille", "lux", 24, 5.27, 1.89, 1.44],
  ["escalade", "Cadillac Escalade", "big", 52, 5.38, 2.06, 1.95],
  ["explorer", "Ford Explorer", "big", 85, 5.05, 2, 1.78],
  ["grandam", "Pontiac Grand Am", "compact", 28, 4.73, 1.79, 1.4],
  ["ram", "Ram 1500", "hd", 46, 5.92, 2.08, 1.97],
  ["subaru", "Subaru Outback", "cross", 49, 4.87, 1.88, 1.68],
];
export const mix = specs.map(([k, , , w]) => [k, w]);
export const chassis = Object.fromEntries(
  specs.map(([n, , base]) => [n, base]),
);
export function configure(kinds) {
  for (const [n, say, base, , l, w, h] of specs) {
    const b = kinds[base],
      x = w / (2 * b.w),
      y = h / b.roof,
      z = l / (2 * b.l);
    kinds[n] = {
      ...b,
      g: "rig_" + n,
      say,
      l: l / 2,
      w: w / 2,
      s: l + 0.23,
      roof: h,
      x: b.x * x,
      r: b.r * y,
      b: b.b * z,
      f: b.f * z,
      hood: b.hood.map((v, i) => v * (i === 2 ? y : z)),
      mir: b.mir.map((v, i) => v * [x, y, z][i]),
      dr: b.dr.map((v) => v * z),
      lamp: b.lamp.map((v) => v * y),
      m: Math.round(b.m * x * y * z),
      stretch: [x, y, z],
    };
    anchor(n, kinds[n]);
    if(n==="honda") Object.assign(kinds[n], {
      x:.843, r:.3677, m:2010, dr:[-.89,.17,1.23,2.285],
      mir:[1.055,1.23,-.82], hood:[-2.295,-1.02,1.108], lamp:[.818,.955]
    });
  }
}
// Keep the crash system's original panel IDs on each new trim piece.
export function customize(g, kinds) {
  for (const [n, , base] of specs) {
    if(n==="honda" && g.rig_honda && g.wheel_honda)continue;
    const k = kinds[n],
      [x, y, z] = k.stretch,
      L = k.l,
      W = k.w,
      H = k.roof;
    const pieces = [],
      black = "#10151c",
      chrome = "#bfc4c9",
      led = "#ffffeb",
      red = "#bf1117";
    function finish(q, c, id, part) {
      q.deleteAttribute("uv");
      const size = q.attributes.position.count,
        C = new T.Color(c),
        a = new Float32Array(size * 3);
      for (let j = 0; j < size; j++) C.toArray(a, j * 3);
      q.setAttribute("color", new T.BufferAttribute(a, 3));
      q.setAttribute(
        "id",
        new T.BufferAttribute(new Float32Array(size).fill(id + part * 16), 1),
      );
      pieces.push(q);
    }
    function bar(c, id, u, v, d, w, h, t, part = 3, rot = 0) {
      finish(
        new T.BoxGeometry(w, h, t).rotateZ(rot).translate(u, v, d),
        c,
        id,
        part,
      );
    }
    // Use the same wheel in the parked mesh and on the moving suspension.
    const spokes = {
      cyber: 7,
      charger: 5,
      f150: 6,
      f250: 8,
      silver: 6,
      colorado: 6,
      malibu: 10,
      honda: 5,
      tesla: 10,
      lambo: 5,
      kia: 5,
      tundra: 6,
      runner: 6,
      deville: 14,
      escalade: 12,
      explorer: 5,
      grandam: 5,
      ram: 5,
      subaru: 8,
    }[n];
    const smoked = [
      "cyber",
      "charger",
      "lambo",
      "tesla",
      "runner",
      "tundra",
      "kia",
    ].includes(n);
    const rim = smoked ? "#697481" : "#e2e5e9",
      split = [
        "lambo",
        "charger",
        "honda",
        "kia",
        "silver",
        "explorer",
      ].includes(n);
    const tire = g.wheel.clone();
    tire.setIndex(
      Array.from(tire.index.array).filter(
        (i) => tire.attributes.id.getX(i) !== 3,
      ),
    );
    pieces.push(tire);
    for (const s of [-1, 1]) {
      const face = s * 0.141;
      // Turned lip, brushed disc, hub and lug circle on either side of the same wheel.
      finish(
        new T.CylinderGeometry(0.228, 0.228, 0.011, 24)
          .rotateZ(Math.PI / 2)
          .translate(s * 0.124, 0.405, 0),
        "#474d53",
        3,
        0,
      );
      finish(
        new T.TorusGeometry(0.252, 0.006, 4, 32)
          .rotateY(Math.PI / 2)
          .translate(s * 0.152, 0.405, 0),
        chrome,
        3,
        0,
      );
      finish(
        new T.CylinderGeometry(0.042, 0.042, 0.012, 12)
          .rotateZ(Math.PI / 2)
          .translate(s * 0.159, 0.405, 0),
        "#15191e",
        2,
        0,
      );
      const nuts = k.tail === "gate" ? 6 : 5;
      for (let i = 0; i < nuts; i++) {
        const a = (i * 2 * Math.PI) / nuts;
        finish(
          new T.CylinderGeometry(0.011, 0.011, 0.012, 6)
            .rotateZ(Math.PI / 2)
            .translate(
              s * 0.161,
              0.405 + 0.056 * Math.cos(a),
              0.056 * Math.sin(a),
            ),
          chrome,
          3,
          0,
        );
      }
      finish(
        new T.TorusGeometry(0.272, 0.009, 5, 32)
          .rotateY(Math.PI / 2)
          .translate(face, 0.405, 0),
        rim,
        3,
        0,
      );
      finish(
        new T.CylinderGeometry(0.073, 0.073, 0.032, 16)
          .rotateZ(Math.PI / 2)
          .translate(face, 0.405, 0),
        rim,
        3,
        0,
      );
      for (let j = 0; j < spokes; j++) {
        const a = (j * 2 * Math.PI) / spokes;
        for (const t of split ? [-1, 1] : [0]) {
          const q = new T.BoxGeometry(
            0.022,
            0.228,
            n === "cyber" ? 0.112 : split ? 0.024 : 0.26 / spokes,
          )
            .rotateX(t * 0.165)
            .translate(face, 0.162, t * 0.02)
            .rotateX(a)
            .translate(0, 0.405, 0);
          finish(q, rim, 3, 0);
        }
      }
    }
    g["wheel_" + n] = mergeGeometries(pieces.splice(0));
    if (n === "cyber") {
      // Faceted body, dark triangular glazing, vault cover and polygonal arches.
      function quad(a, b, c, d, id, part, col) {
        const q = new T.BufferGeometry();
        q.setAttribute(
          "position",
          new T.Float32BufferAttribute([a, b, c, d].flat(), 3),
        );
        q.setIndex(a[0] > 0 ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0]);
        q.computeVertexNormals();
        finish(q, col, id, part);
      }
      bar(black, 2, 0, 0.49, 0, 1.38, 0.27, 5.45, 0);
      bar("#ffffff", 0, 0, 0.835, 0, 1.39, 0.5, 5.62, 0);
      bar("#ffffff", 0, 0, 0.844, -2.795, 1.93, 0.38, 0.05, 3);
      bar(black, 2, 0, 0.432, -2.75, 1.8, 0.153, 0.13, 3);
      bar(black, 2, 0, 0.502, 0, 1.34, 0.246, 5.46, 0);
      for (const j of [-1, 1]) {
        bar(led, 6, j * 0.723, 0.564, -2.86, 0.246, 0.038, 0.021, 3);
        bar(black, 2, j * 0.963, 0.46, 0, 0.112, 0.243, 2.61, 0);
      }
      for (const s of [-1, 1]) {
        const side = (a, b, c, d, id, part, col) =>
          quad(
            ...[a, b, c, d].map(([z, y, x]) => [s * x, y, z]),
            id,
            part,
            col,
          );
        // Leave actual wheel openings behind the angular arch trim.
        const contour = [[-2.82, 0.56]];
        for (const z of [k.f, k.b])
          contour.push(
            [z - 0.55, 0.56],
            [z - 0.302, 0.902],
            [z + 0.302, 0.902],
            [z + 0.55, 0.56],
          );
        contour.push([2.82, 0.56]);
        for (let j = 1; j < contour.length; j++) {
          const [a, h] = contour[j - 1],
            [b, t] = contour[j];
          const top = (z) => [z, 1.04 + (0.24 * (z + 2.82)) / 5.64, 0.96];
          side([a, h, 0.96], top(a), top(b), [b, t, 0.96], 0, 0, "#ffffff");
        }
        const ridge = [
          [-2.82, 1.04, 0.96],
          [-1.94, 1.3, 0.91],
          [-0.28, H, 0.805],
          [1, 1.59, 0.865],
          [2.82, 1.28, 0.96],
        ];
        const belt = (z) => [z, 1.04 + (0.24 * (z + 2.82)) / 5.64, 0.96];
        for (let j = 1; j < ridge.length; j++) {
          const a = ridge[j - 1],
            b = ridge[j];
          side(belt(a[0]), a, b, belt(b[0]), 0, 0, "#ffffff");
        }
        side(
          [-1.38, 1.15, 0.972],
          [-0.27, 1.73, 0.835],
          [0.03, 1.68, 0.85],
          [0.03, 1.208, 0.972],
          1,
          s < 0 ? 8 : 9,
          "#17242f",
        );
        side(
          [0.1, 1.21, 0.972],
          [0.1, 1.67, 0.86],
          [1.04, 1.51, 0.898],
          [1.04, 1.25, 0.971],
          1,
          s < 0 ? 10 : 11,
          "#17242f",
        );
        for (const axle of [k.f, k.b]) {
          for (const j of [-1, 1]) {
            const q = new T.BoxGeometry(0.112, 0.61, 0.105)
              .rotateX(j * 0.53)
              .translate(s * 0.989, 0.637, axle + j * 0.42);
            finish(q, black, 2, axle < 0 ? (s < 0 ? 5 : 6) : 0);
          }
          bar(black, 2, s * 0.989, 0.878, axle, 0.117, 0.1, 0.63, 0);
        }
        for (const z of [k.f, k.b])
          finish(
            new T.CylinderGeometry(0.46, 0.46, 0.042, 14)
              .rotateZ(Math.PI / 2)
              .translate(s * 0.735, k.r, z),
            black,
            2,
            0,
          );
        bar(black, 2, s * 1.024, 1.21, -0.94, 0.21, 0.1, 0.19, s < 0 ? 1 : 2);
        for (const d of [0.04, 1.08, -1.42])
          bar("#303439", 2, s * 0.971, 0.9, d, 0.016, 0.62, 0.013, 0);
      }
      const line = (z, y, x) => [
        [-x, y, z],
        [x, y, z],
      ];
      const panel = (a, b, i, p, c) => quad(a[0], a[1], b[1], b[0], i, p, c);
      panel(line(-2.82, 1.04, 0.96), line(-1.94, 1.3, 0.91), 0, 7, "#ffffff");
      panel(line(-1.94, 1.3, 0.91), line(-0.28, H, 0.805), 1, 0, "#18232d");
      panel(line(-0.28, H, 0.805), line(1, 1.59, 0.865), 1, 0, "#15212b");
      panel(line(1, 1.59, 0.865), line(2.82, 1.28, 0.96), 2, 12, "#343638");
      bar("#ffffff", 0, 0, 0.9, 2.77, 1.92, 0.75, 0.11, 12);
      bar(black, 2, 0, 0.565, -2.8, 1.96, 0.23, 0.11);
      bar(black, 2, 0, 0.56, 2.8, 1.96, 0.22, 0.13, 4);
      for (let j = 0; j < 17; j++)
        bar(
          "#252629",
          2,
          0,
          1.582 - 0.017 * j,
          1.09 + 0.1 * j,
          1.67,
          0.013,
          0.021,
          12,
        );
      bar(led, 6, 0, 1.023, -2.83, 1.91, 0.048, 0.04);
      badge(n, finish, 0.87, -2.825, 0.124);
      badge(n, finish, 1.053, 2.83, 0.152, true);
      badge(n, finish, 0.839, 2.831, 0.604, true, true, 0.124);
      bar(red, 5, 0, 1.22, 2.83, 1.86, 0.048, 0.04, 12);
    } else {
      bodywork(n, k, finish, bar);
      const fasciaStart = pieces.length;
      const truck = base === "hd",
        suv = base === "big" || base === "cross";
      fascia(n, k, bar, finish);
      // Curve the lamp clusters round the corners of the bumper.
      for (const q of pieces.slice(fasciaStart)) {
        const p = q.attributes.position;
        for (let j = 0; j < p.count; j++) {
          const z = p.getZ(j),
            u = Math.abs(p.getX(j)) / W;
          if (z < 0) {
            const sweep =
              (truck
                ? 0.1
                : suv
                  ? 0.19
                  : n === "lambo"
                    ? 0.44
                    : n === "tesla"
                      ? 0.55
                      : 0.32) *
              Math.pow(Math.max(0, u - 0.635) / 0.365, 2) *
              0.82;
            if (n === "tesla" && p.getY(j) > 0.5) p.setY(j, p.getY(j) - 0.062);
            p.setZ(
              j,
              z +
                sweep +
                (n === "lambo" ? Math.max(0, p.getY(j) - 0.31) * 0.39 : 0),
            );
          }
        }
        q.computeVertexNormals();
      }
      for (const s of [-1, 1]) {
        if (suv)
          for (const z of [-0.34, 1.18])
            bar(black, 2, s * W * 0.61, H - 0.115, z, 0.062, 0.22, 0.142, 0);
        if (suv)
          bar(
            n === "subaru" ? black : chrome,
            n === "subaru" ? 2 : 3,
            s * W * 0.61,
            H - 0.042,
            0.42,
            0.055,
            0.054,
            n === "runner" ? 2.08 : 1.77,
            0,
          );
        if (n === "grandam")
          for (let i = 0; i < 3; i++)
            bar(
              "#ffffff",
              0,
              s * W * 0.986,
              0.44 + i * 0.055,
              0,
              0.045,
              0.033,
              1.85,
              0,
            );
        if (truck) bar("#26292c", 2, s * W, 0.31, 0, 0.14, 0.08, 2.39, 0);
      }
      if (truck) {
        bar(black, 2, 0, H * 0.592, L + 0.018, 0.29, 0.082, 0.044, 12);
      }
      if (n === "runner" || n === "subaru")
        for (const d of [-0.2, 0.88])
          bar(black, 2, 0, H + 0.006, d, 1.47, 0.05, 0.086, 0);
    }
    g[k.g] = mergeGeometries(pieces);
  }
}
