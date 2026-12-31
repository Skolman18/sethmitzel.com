import {subInfo} from "./sandwich.js";
import { beerAt, beerIcon, beerModel, packSize, drinkSize } from "./beer.js";
import { baitBox, baitThumbnail, showBait } from "./bait.js";
import * as T from "three";
import { LITE } from "../lite.js";
// Unmodified retail product shots and source URLs in one length-prefixed archive.
// The coordinates below select the package inside each shot, in original pixels.
const maps = new Map(),
  sources = new Map();
let loading;
// phones drop a download or a picture now and then: ask again before giving up
const again = async (f, n = 3) => {
  for (;;)
    try {
      return await f();
    } catch (e) {
      if (!--n) throw e;
      await new Promise((r) => setTimeout(r, 700));
    }
};
const picture = (src) =>
  again(async () => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  });
export function loadPackages() {
  return (loading ??= Promise.all([
    readArchive("real/products.bin?v=2"),
    readArchive("real/cooler.bin"),
    readArchive("real/tea.bin"),
    ...[0, 1, 2].map(async (i) => {
      const key = "shelf" + i,
        image = await picture("real/" + key + ".jpg").catch((e) => console.warn(key, e));
      if (!image) return;
      sources.set(key, image.src);
      // these photos are far bigger than a shelf needs (one is 7,300 dots wide)
      const k = Math.min(1, (LITE.on ? 2048 : 4096) / Math.max(image.width, image.height));
      let pic = image;
      if (k < 1) {
        pic = document.createElement("canvas");
        pic.width = Math.round(image.width * k);
        pic.height = Math.round(image.height * k);
        const x = pic.getContext("2d");
        x.imageSmoothingQuality = "high";
        x.drawImage(image, 0, 0, pic.width, pic.height);
      }
      const texture = new T.Texture(pic);
      texture.colorSpace = T.SRGBColorSpace;
      texture.needsUpdate = true;
      maps.set(key, texture);
    }),
  ]).catch((e) => {
    loading = null;
    throw e;
  }));
}
function readArchive(url) {
  return again(() =>
    fetch(url).then((r) => {
      if (!r.ok) throw Error("Product photos " + r.status);
      return r.arrayBuffer();
    }),
  ).then(async (data) => {
      const length = new DataView(data).getUint32(0, true),
        index = JSON.parse(
          new TextDecoder().decode(new Uint8Array(data, 4, length)),
        );
      await Promise.all(
        Object.entries(index).map(async ([key, [offset, size]]) => {
          const bytes = new Uint8Array(data, 4 + length + offset, size),
            src = URL.createObjectURL(
              new Blob([bytes], {
                type:
                  bytes[0] === 137
                    ? "image/png"
                    : bytes[0] === 82
                      ? "image/webp"
                      : "image/jpeg",
              }),
            );
          const image = await picture(src).catch((e) => console.warn(key, e));
          if (!image) return;
          sources.set(key, src);
          const map = new T.Texture(image);
          map.colorSpace = T.SRGBColorSpace;
          map.anisotropy = 4;
          map.needsUpdate = true;
          maps.set(key, map);
        }),
      );
    });
}
// width, height and depth in metres; image edges. Back panels are separate photos where available.
const snacks = [
  [0.14, 0.178, 0.057, 65, 21, 334, 386],
  [0.157, 0.206, 0.064, 48, 2, 451, 496],
  [0.154, 0.206, 0.057, 58, 3, 440, 497],
  [0.153, 0.208, 0.06, 63, 4, 436, 495],
  [0.139, 0.041, 0.022, 16, 184, 484, 315],
  [0.124, 0.057, 0.021, 42, 156, 458, 344],
  [0.14, 0.068, 0.028, 4, 3, 496, 233],
  [0.143, 0.065, 0.024, 14, 143, 486, 357],
  [0.152, 0.213, 0.064, 79, 3, 418, 497],
  [0.148, 0.19, 0.051, 84, 49, 424, 449],
  [0.145, 0.205, 0.057, 73, 2, 428, 496],
  [0.138, 0.197, 0.066, 7, 4, 380, 495],
  [0.146, 0.188, 0.038, 27, 21, 418, 478],
  [0.077, 0.159, 0.033, 2, 4, 240, 496],
  [0.136, 0.035, 0.02, 2, 186, 498, 314],
  [0.153, 0.242, 0.064, 44, 11, 340, 479],
];
const frames = [
  [250, 20, 388, 67, 0.066, 0.157],
  [343, 22, 1711, 318, 0.053, 0.134],
  [255, 58, 452, 67, 0.058, 0.156],
  [250, 21, 385, 67, 0.066, 0.157],
  [192, 2, 496, 88, 0.073, 0.195],
  [192, 2, 496, 88, 0.073, 0.195],
  [192, 2, 496, 88, 0.073, 0.195],
  [191, 12, 489, 84, 0.073, 0.195],
  [335, 33, 471, 68, 0.072, 0.227],
  [198, 7, 493, 79, 0.074, 0.222],
  [335, 39, 465, 68, 0.072, 0.222],
  [250, 27, 477, 74, 0.074, 0.222],
  [345, 8, 492, 78, 0.072, 0.227],
  [195, 8, 492, 79, 0.074, 0.221],
  [187, 10, 487, 75, 0.072, 0.224],
  [346, 10, 492, 67, 0.066, 0.24],
];
// Keep the catalog IDs stable across the texture archive, shelves and checkout.
for (let id = 62; id <= 67; id++)
  frames[id - 16] = [176, 9, id < 65 ? 880 : 881, 169, 0.053, 0.134];
frames[68 - 16] = [198, 20, 486, 92, 0.066, 0.157];
frames[69 - 16] = [198, 22, 486, 92, 0.066, 0.157];
snacks[70] = [0.154, 0.037, 0.008, 13, 195, 487, 305];
snacks[71] = [0.167, 0.097, 0.036, 3, 111, 497, 389];
snacks[72] = [0.128, 0.18, 0.043, 101, 36, 398, 466];
snacks[73] = [0.143, 0.199, 0.054, 83, 14, 418, 485];
const isSnack = (i) => !!snacks[i],
  isDrink = (i) => !!frames[i - 16],
  isTin = (i) => i >= 32 && i < 62,
  isCan = (i) => i < 20 || i >= 62;
export const height = (i) =>
  beerAt(i)
    ? packSize(i).h
    : i === 74
      ? 0.08
      : isSnack(i)
        ? snacks[i][1]
        : isDrink(i)
          ? frames[i - 16][5]
          : 0.07;
export function thumbnail(i) {
  if (beerAt(i)) return beerIcon(i, sources);
  if (i === 74) return baitThumbnail();
  const span = document.createElement("span"),
    m = maps.get(String(i));
  if (!m) return span;
  const { width: w, height: h } = m.image;
  let [l, t, r, b] = isSnack(i)
    ? snacks[i].slice(3)
    : isDrink(i)
      ? (() => {
          const [x, y, end, r] = frames[i - 16];
          return [x - r, y, x + r, end];
        })()
      : i < 44 || i === 61
        ? [27, 0, 433, 405]
        : [0, 0, w, h];
  const scale = Math.min(36 / (r - l), 38 / (b - t));
  span.style.cssText =
    "display:block;flex:none;background-repeat:no-repeat;border-radius:" +
    (isTin(i) ? "50%" : "3px");
  Object.assign(span.style, {
    width: (r - l) * scale + "px",
    height: (b - t) * scale + "px",
    backgroundImage: "url(" + sources.get(String(i)) + ")",
    backgroundSize: w * scale + "px " + h * scale + "px",
    backgroundPosition: -l * scale + "px " + -t * scale + "px",
  });
  return span;
}
// Two continuous half shells. Project the photographed facing across the curved surface.
function shell(i, cols, rows, point, open = false) {
  const pos = [],
    uv = [],
    idx = [],
    g = new T.BufferGeometry(),
    mats = [];
  for (let face = 0; face < 2; face++) {
    const back = face && maps.has("b" + i),
      map = maps.get(back ? "b" + i : String(i)),
      start = idx.length;
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k <= cols; k++) {
        const [x, y, z, u, v] = point(k / cols, j / rows, !!back, j);
        const n = pos.length / 3;
        pos.push(face ? -x : x, y, face ? -z : z);
        uv.push(u, 1 - v);
        if (k && j)
          idx.push(n - cols - 2, n - cols - 1, n, n - cols - 2, n, n - 1);
      }
    g.addGroup(start, idx.length - start, face);
    mats.push(
      new T.MeshStandardMaterial({
        map,
        roughness: isSnack(i) ? 0.46 : 0.32,
        metalness: isDrink(i) && isCan(i) ? 0.18 : 0,
        emissiveMap: map,
        emissive: 0xffffff,
        emissiveIntensity: 0.36,
        side: T.FrontSide,
      }),
    );
  }
  if (isSnack(i)) {
    // Join the printed faces around the crimped ends and bottom gusset.
    const start = idx.length,
      stride = cols + 1,
      count = stride * (rows + 1);
    for (const row of open ? [0] : [0, rows]) {
      for (let k = 0; k < cols; k++) {
        const a = row * stride + k,
          b = count + row * stride + cols - k;
        if (row) idx.push(a, a + 1, b, b, a + 1, b - 1);
        else idx.push(a, b, a + 1, b, b - 1, a + 1);
      }
    }
    g.addGroup(start, idx.length - start, 0);
  }
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return [g, mats];
}
function wrapper(i, fine, open = false) {
  const [w, h, d, x0, y0, x1, y1] = snacks[i],
    bar = [4, 5, 6, 7, 14, 70, 71].includes(i),
    stand = [0, 12, 13, 15].includes(i);
  const rows = fine ? 54 : 12,
    cols = fine ? 58 : 10;
  return shell(
    i,
    cols,
    rows,
    (s, t, back) => {
      if (open) t *= 0.875 + 0.009 * Math.sin(s * 91);
      const u = s * 2 - 1,
        a = Math.abs(u),
        mid = Math.sin(t * Math.PI),
        edge = Math.min(1, (1 - a) * 9);
      const seal = bar
        ? Math.min(1, (1 - a) * 7)
        : Math.min(
            1,
            Math.max(
              0,
              (Math.min(stand ? 0.118 + t * 0.25 : t, 1 - t) - 0.044) * 12,
            ),
          );
      const pinch = 1 - mid * (bar ? 0.005 : stand ? 0.024 : 0.104);
      const notch =
        stand && fine ? 0.035 * Math.exp(-(((t - 0.926) * 99) ** 2)) : 0;
      const x = w * 0.5 * u * (pinch - notch * a ** 10);
      const y = h * t + 0.0016 * Math.sin(a * 8 + i) * Math.sin(t * Math.PI);
      const fold =
        (0.0011 * Math.sin(u * 24 + t * 9) +
          0.00065 * Math.sin(u * 53 - t * 13)) *
        (1 - mid * 0.68);
      const ribs =
        0.00055 * Math.sin((bar ? t : s) * Math.PI * 62) * (1 - seal);
      const zip = i === 0 ? 0.0018 * Math.exp(-(((t - 0.893) * 130) ** 2)) : 0;
      const depth =
        d *
        0.5 *
        (bar ? Math.pow(1 - a ** 8, 0.35) : Math.sqrt(1 - a ** 2)) *
        (0.014 + 0.986 * seal) *
        (stand ? 1.17 - 0.63 * t : 0.9 + 0.1 * mid);
      const z = Math.max(0, depth + edge * (fold + ribs + zip));
      let l = x0,
        r = x1;
      if (back && i === 8) {
        l = 2;
        r = 350;
      }
      if (back && i === 11) {
        l = 72;
        r = 428;
      }
      const image = maps.get(back ? "b" + i : String(i)).image;
      return [
        x,
        y,
        z,
        ((l + r) / 2 + (r - l) * 0.48 * u * pinch) / image.width,
        back && i === 70 ? 1 - t : (y1 - t * (y1 - y0)) / image.height,
      ];
    },
    open,
  );
}
// Height fractions measured from the foot. Inset base, embossed grip rings, shoulder,
// neck, tamper band and knurled cap each have their own cross section.
const sports = [
  [0, 0.64],
  [0.008, 0.84],
  [0.023, 0.94],
  [0.056, 0.995],
  [0.089, 1],
  [0.096, 0.96],
  [0.104, 0.98],
  [0.51, 0.98],
  [0.52, 0.95],
  [0.53, 0.99],
  [0.539, 0.95],
  [0.549, 1],
  [0.58, 1],
  [0.593, 0.97],
  [0.605, 0.84],
  [0.617, 0.81],
  [0.634, 0.82],
  [0.65, 0.966],
  [0.671, 1],
  [0.762, 1],
  [0.804, 0.95],
  [0.839, 0.855],
  [0.86, 0.7],
  [0.881, 0.48],
  [0.902, 0.48],
  [0.907, 0.556],
  [0.915, 0.56],
  [0.919, 0.48],
  [0.922, 0.565],
  [0.939, 0.565],
  [0.942, 0.54],
  [0.946, 0.565],
  [0.993, 0.565],
  [1, 0.534],
];
const cans = [
  [0, 0.8],
  [0.012, 0.86],
  [0.026, 0.95],
  [0.049, 1],
  [0.9, 1],
  [0.923, 0.99],
  [0.958, 0.892],
  [0.966, 0.836],
  [0.978, 0.836],
  [0.983, 0.862],
  [0.996, 0.862],
  [1, 0.835],
];
function beverage(i, fine, open = false) {
  const [cx, top, bottom, r, w, h] = frames[i - 16],
    can = isCan(i),
    sport = i >= 20 && i <= 23;
  let profile = can
    ? cans
    : sport
      ? sports
      : [
          [0, 0.66],
          [0.012, 0.84],
          [0.044, 0.96],
          [0.095, 1],
          [0.161, 1],
          [0.225, i === 31 ? 1 : 0.92],
          [0.29, i === 31 ? 1 : 0.855],
          [0.356, i === 31 ? 1 : 0.913],
          [0.419, 0.996],
          [0.435, 1],
          [0.66, 1],
          [0.69, 0.985],
          [0.744, 0.91],
          [0.803, 0.707],
          [0.85, 0.488],
          [0.885, 0.395],
          [0.902, 0.394],
          [0.908, 0.51],
          [0.915, 0.51],
          [0.917, 0.4],
          [0.921, 0.44],
          [0.939, 0.44],
          [0.943, 0.408],
          [0.946, 0.443],
          [0.991, 0.443],
          [1, 0.409],
        ];
  if (fine && !can)
    profile = profile.flatMap(([t, r]) =>
      t === 0.946
        ? [
            [t, r],
            [0.948, r],
            [0.988, r],
          ]
        : [[t, r]],
    );
  if (open && !can) profile = profile.filter(([t]) => t <= 0.919);
  return shell(i, fine ? 144 : 9, profile.length - 1, (s, unused, back, j) => {
    const [t, rho] = profile[j],
      a = (s - 0.5) * Math.PI;
    const base =
      !can && t < 0.116
        ? 0.095 * (1 - t / 0.116) * Math.cos(5 * (a + Math.PI / 2))
        : 0;
    const ridges =
      fine && !can && t > 0.946 && t < 1 ? 0.011 * Math.cos(a * 72) : 0;
    const radius = w * 0.5 * (rho + base + ridges);
    let mid = cx,
      span = r,
      start = top,
      end = bottom;
    if (back && i === 19) {
      mid = 99;
      span = 94;
      start = 3;
      end = 495;
    }
    if (back && i === 29) {
      mid = 250;
      span = 77;
      start = 12;
      end = 490;
    }
    const img = maps.get(back ? "b" + i : String(i)).image;
    const z = radius * Math.cos(a);
    return [
      radius * Math.sin(a),
      t * h,
      z,
      (mid + span * rho * Math.sin(a) * 0.952) / img.width,
      (end - (end - start) * t) / img.height,
    ];
  });
}
function tin(i) {
  const map = maps.get(String(i)),
    classic = i < 44 || i === 61;
  const g = new T.CylinderGeometry(0.0349, 0.0349, 0.0198, 36)
    .rotateX(Math.PI / 2)
    .rotateZ(Math.PI / 2)
    .translate(0, 0.035, 0);
  const uv = g.attributes.uv;
  for (let n = 0; n < uv.count; n++)
    uv.setXY(
      n,
      0.5 + (uv.getX(n) - 0.5) * (classic ? 0.856 : 0.955),
      (classic ? 0.562 : 0.5) + (uv.getY(n) - 0.5) * (classic ? 0.857 : 0.955),
    );
  const rim = new T.MeshStandardMaterial({ color: 0xe3e3e3, roughness: 0.42 });
  return [g, [rim, new T.MeshBasicMaterial({ map, toneMapped: false }), rim]];
}
export const packageModel = (i, fine = false, open = false) =>
  beerAt(i)
    ? beerModel(i, maps)
    : i === 74
      ? baitBox()
      : isTin(i)
        ? tin(i)
        : isSnack(i)
          ? wrapper(i, fine, open)
          : beverage(i, fine, open);
export function trim(i, put, open = false) {
  if (beerAt(i) || isSnack(i) || i === 74) return;
  if (isTin(i)) {
    for (const z of [0.008, 0.002, -0.008])
      put("ring", 0, 0.035, z, 0.0349, 0.00052, 0xe9e9e8, true);
    put("ring", 0, 0.035, 0.0028, 0.03495, 0.00028, 0x83898b, true);
    return;
  }
  const h = height(i),
    r = frames[i - 16][4] / 2,
    can = isCan(i);
  put("disc", 0, 0.001, 0, r * (can ? 0.81 : 0.74), 0.002, 0x90949a);
  if (can) {
    put("disc", 0, h - 0.001, 0, r * 0.84, 0.0015, 0xa6a9a9);
    put("ring", 0, h, 0, r * 0.833, 0.00087, 0xebebeb);
    put("ring", 0, h - 0.0001, 0, r * 0.73, 0.00053, 0x656667);
    put(
      "tab",
      0,
      h + 0.0004,
      0.006,
      0.006,
      0.0012,
      i === 16 ? 0x97c220 : i >= 62 && i <= 67 ? 0x15568f : 0xdededa,
    );
    put("disc", 0, h + 0.0006, 0, 0.002, 0.001, 0x797c80);
  } else {
    if (open) return;
    const rad = r * (i < 24 ? 0.545 : 0.421),
      c =
        i < 24
          ? 0xf47412
          : [
              0xcf1919, 0x164aa3, 0x33982a, 0x721029, 0xaaaaaa, 0x9cb926,
              0x2753b1, 0xe3e4e7,
            ][i - 24];
    put("disc", 0, h - 0.001, 0, rad, 0.002, c);
    put("ring", 0, h - 0.0002, 0, rad * 0.92, 0.00046, c);
  }
}
export function trimShape(kind, fine = false) {
  const n = fine ? 64 : 12;
  if (kind === "disc") return new T.CylinderGeometry(1, 1, 1, n);
  return new T.TorusGeometry(1, kind === "tab" ? 0.27 : 0.025, fine ? 8 : 4, n)
    .rotateX(Math.PI / 2)
    .scale(1, 1, kind === "tab" ? 1.6 : 1);
}
export function foodInfo(id) {
 if(id<=-40&&id>=-59)return {coffee:true,fountain:true,drink:true,w:.1,h:.16,d:.1,portions:5};
 if(id<=-26&&id>=-29)return {coffee:true,drink:true,w:.09,h:.14,d:.09,portions:4};
 if(id<=-22)return {ice:true,w:.086,h:.12,d:.086,portions:4};
 if(id<=-20)return {pizza:true,w:.37,h:.048,d:.37,portions:8};
 if(id<=-10)return {meal:true,w:.114,h:.103,d:.108};
 if(id<0)return subInfo(id);
 if(isTin(id))return {tin:true,w:.07,h:.07,d:.019,portions:15};
  if (beerAt(id)) return drinkSize(id);
  if (isSnack(id))
    return { w: snacks[id][0], d: snacks[id][2], h: height(id), drink: false };
  if (isDrink(id))
    return {
      w: frames[id - 16][4],
      d: frames[id - 16][4],
      h: height(id),
      drink: true,
      can: isCan(id),
    };
}
export function makePackage(i, open = false, inHand = false) {
  const model = new T.Group();

  model.add(
    new T.Mesh(
      ...(inHand && beerAt(i)
        ? beerModel(i, maps, true, open)
        : packageModel(i, true, open)),
    ),
  );
  trim(
    i,
    (kind, x, y, z, r, h, c, vertical) => {
      const q = new T.Mesh(
        trimShape(kind, true),
        new T.MeshStandardMaterial({
          color: c,
          roughness: 0.3,
          metalness: 0.16,
        }),
      );
      q.scale.set(r, kind === "disc" ? h : kind === "tab" ? r : h / 0.025, r);
      q.position.set(x, y, z);
      if (vertical) q.rotation.x = Math.PI / 2;
      if (open && kind === "tab") q.rotation.x = -0.45;
      model.add(q);
    },
    open,
  );

  return model;
}
// The inspection camera uses a higher sampling rate for the same surface profiles.
let renderer;
export function inspect(i, title, price, take) {
  const dialog = document.createElement("dialog");
  dialog.id = "inspect-item";
  dialog.style.cssText =
    "width:min(410px,94vw);max-height:88vh;border:0;border-radius:20px;padding:18px;background:#f5f7fa;color:#132946;box-shadow:0 15px 90px #0007;text-align:center";
  const label = document.createElement("strong");
  label.textContent = title;
  label.style.font = "bold 20px system-ui";
  dialog.append(label);
  renderer ??= new T.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  renderer.setSize(750, 840, false);
  canvas.style.cssText =
    "display:block;margin:6px auto;width:min(100%,47vh);height:auto;touch-action:none;cursor:grab";
  dialog.append(canvas);
  const note = document.createElement("div");
  note.textContent = "Drag to rotate";
  note.style.cssText = "font:13px system-ui;margin:0 0 12px";
  dialog.append(note);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 750 / 840, 0.001, 4);
  const pivot = new T.Group(),
    model = makePackage(i);
  scene.add(pivot);
  pivot.add(model);
  const size = beerAt(i)
    ? Math.max(packSize(i).h, packSize(i).w * 1.22)
    : i === 74
      ? 0.213
      : isSnack(i)
        ? Math.max(snacks[i][0] * 1.12, height(i))
        : height(i);
  camera.position.set(0, 0, size * 2.48);
  model.position.y = -height(i) / 2;
  scene.add(new T.HemisphereLight(0xffffff, 0xb0c2d2, 1.43));
  const light = new T.DirectionalLight(0xfff9ed, 1.74);
  light.position.set(4, 5, 4);
  scene.add(light);
  const fill = new T.DirectionalLight(0xcddfff, 1.8);
  fill.position.set(-3, 2, -2);
  scene.add(fill);
  pivot.rotation.set(0.115, -0.18, 0, "YXZ");
  const draw = () => renderer.render(scene, camera);
  if (i === 74) showBait(model, pivot, dialog, draw);
  let last = null;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    last = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (!last) return;
    pivot.rotation.y += (e.clientX - last[0]) * 0.016;
    pivot.rotation.x += (e.clientY - last[1]) * 0.016;
    last = [e.clientX, e.clientY];
    draw();
  };
  canvas.onlostpointercapture = () => (last = null);
  for (const [txt, action] of [
    ["Back", null],
    ["Add  ·  " + price, take],
  ]) {
    if (!take && txt !== "Back") continue;
    const b = document.createElement("button");
    b.style.cssText =
      "border:0;padding:12px 19px;margin:4px;border-radius:10px;color:#092855;font:bold 14px system-ui;background:" +
      (action ? "#ffcc23" : "#dbe3ee");
    b.textContent = txt;
    b.onclick = () => {
      dialog.close();
      action?.();
    };
    dialog.append(b);
  }
  dialog.onclose = () => {
    model.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        for (const m of [].concat(o.material)) m.dispose();
      }
    });
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  draw();
}
