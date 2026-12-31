import {taps,fountainId,cupImage} from '../../bay-shop/service.js';
import {casework} from "../../bay-shop/casework.js";
import {fixtures} from "../../bay-shop/fixtures.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {coldRoom} from "./coldroom.js";
import {beers} from "./beer.js";
import {createBag} from "./provisions.js";
import {
  foodInfo,
  loadPackages,
  packageModel,
  trim,
  trimShape,
  inspect,
  thumbnail,
  height,
} from "./packaging.js";
import * as T from "three";
import { priceTags } from "./look/goods.js";
import { lightAll } from "./look/roomlight.js";
import { addFood, stash } from "../stash.js";
import { hands } from "../hands.js";
// faces with the same print next to each other, so a package takes fewer drawing orders
const fewer = ([g, mats]) => {
  if (!Array.isArray(mats) || !g.index || !g.groups.length) return [g, mats];
  const by = new Map();
  for (const q of g.groups) {
    const m = mats[q.materialIndex],
      k = m.map ? m.map.uuid + m.type : m.uuid;
    if (!by.has(k)) by.set(k, [m, []]);
    by.get(k)[1].push(q);
  }
  if (by.size === g.groups.length) return [g, mats];
  const src = g.index.array,
    out = [],
    list = [];
  g.clearGroups();
  for (const [m, qs] of by.values()) {
    const start = out.length;
    for (const q of qs) for (let i = q.start; i < Math.min(src.length, q.start + q.count); i++) out.push(src[i]);
    g.addGroup(start, out.length - start, list.length);
    list.push(m);
  }
  g.setIndex(out);
  return [g, list];
};
// Names, package colors, shelf prices in game cents, and package type.
// Product indices are shared by the shelf geometry, hit targets and register.
const items = [
  ["Dot’s", "Homestyle Pretzels", "#ac151f", 349],
  ["Doritos", "Nacho Cheese", "#cb2216", 249],
  ["Lay’s", "Classic", "#fbc80d", 229],
  ["Cheetos", "Crunchy", "#ef6c13", 249],
  ["Snickers", "Peanuts & Caramel", "#481e11", 199],
  ["Reese’s", "Peanut Butter Cups", "#f56a0a", 219],
  ["M&M’s", "Peanut", "#ffca14", 229],
  ["Skittles", "Original", "#cf111f", 219],
  ["Ruffles", "Original", "#114293", 229],
  ["Takis", "Fuego", "#491b90", 279],
  ["Fritos", "Original", "#f6c228", 229],
  ["Smartfood", "White Cheddar", "#16181c", 259],
  ["Jack Link’s", "Original Beef Jerky", "#9e1a12", 649],
  ["Planters", "Salted Peanuts", "#003578", 229],
  ["KIND", "Dark Chocolate Nuts", "#262323", 249],
  ["Chex Mix", "Traditional", "#1355ac", 299],
  ["Monster", "Original Energy", "#101214", 339, "can"],
  ["Red Bull", "Energy Drink", "#2243ae", 329, "slim"],
  ["CELSIUS", "Sparkling Orange", "#faf7eb", 319, "slim"],
  ["Monster", "Zero Ultra", "#eeeef2", 339, "can"],
  ["Gatorade", "Cool Blue", "#158ec9", 269, "sport"],
  ["Gatorade", "Fruit Punch", "#dd1827", 269, "sport"],
  ["Gatorade", "Lemon Lime", "#bbd51b", 269, "sport"],
  ["Gatorade", "Orange", "#f37c18", 269, "sport"],
  ["Coca-Cola", "Original Taste", "#db1423", 249, "pop"],
  ["Pepsi", "Original", "#1549bd", 249, "pop"],
  ["Sprite", "Lemon Lime", "#139645", 249, "pop"],
  ["Dr Pepper", "23 Flavors", "#831431", 249, "pop"],
  ["Diet Coke", "Diet Cola", "#c2c5cb", 249, "pop"],
  ["Mountain Dew", "Original", "#5baa25", 249, "pop"],
  ["Aquafina", "Purified Water", "#0f4494", 199, "water"],
  ["Smartwater", "Vapor Distilled", "#0956ab", 299, "water"],
];
for (const [brand, flavors] of [
  [
    "ZYN",
    [
      "Cool Mint",
      "Peppermint",
      "Wintergreen",
      "Spearmint",
      "Cinnamon",
      "Citrus",
      "Coffee",
      "Chill",
      "Smooth",
      "Black Cherry",
      "Peach",
      "Dragonberry",
    ],
  ],
  [
    "ZYN Ultra",
    [
      "Citrus Zest",
      "Wintergreen Blast",
      "Peppermint Frost",
      "Arctic Mint",
      "Fresh Spearmint",
      "Signature Smooth",
    ],
  ],
  [
    "VELO Plus",
    [
      "Spearmint",
      "Wintergreen",
      "Mint",
      "Peppermint",
      "Wild Berry",
      "Citrus Chill",
      "Dragon Fruit",
      "Cappuccino",
      "Tropical Heat",
      "Watermelon Chill",
      "Smooth",
    ],
  ],
  ["ZYN", ["Menthol"]],
])
  for (const flavor of flavors) items.push([brand, flavor, "#fff", 599, "tin"]);
items.push(
  ...[
    "Watermelon",
    "Tropical",
    "Juneberry",
    "Strawberry Apricot",
    "Iced Vanilla Berry",
    "White Peach",
  ].map((flavor) => ["Red Bull", flavor, "#aaa", 329, "slim"]),
  ["C4", "Frozen Bombsicle", "#fdd523", 349, "can"],
  ["C4 Ultimate", "Cherry Bomb Frost", "#222", 379, "can"],
  ["Airheads", "Blue Raspberry", "#1a87cc", 79],
  ["NERDS", "Rainbow Gummy Clusters", "#f09", 299],
  ["Trolli", "Sour Brite Crawlers · Gummy Worms", "#222", 329],
  ["Combos", "Pizzeria Pretzel", "#294", 319],
  ["Live bait", "Nightcrawlers · 12 count", "#285", 449, "bait"],
);
for (const [brand,price,,count,kind] of beers)items.push([brand,count===1?(kind==="b"?"Single bottle":kind==="24oz"?"24 oz can":"Single can"):count+" pack","#16355f",price,"beer"]);
const money = (n) => "$" + (n / 100).toFixed(2),
  name = (i) => items[i][0] + " " + items[i][1];
const fountainStart=items.length;
for(const ice of [false,true])for(const t of taps)
 items.push([t.name,'20 oz'+(ice?' • ice':''),t.bg,t.name==='Water'?0:149,'fountain']);
const picture=i=>i>=fountainStart?cupImage(i-fountainStart):thumbnail(i);

function counter(box, sign, put) {
  // Each spring lane holds a row of 70 mm tins. The clerk hands one over per selection.
  const charcoal = "#202731",
    aluminium = "#a4a8ad";
  for (const [j, ids] of [
    [
      0,
      Array.from({ length: 12 }, (_, k) => 32 + k).concat([
        61, 44, 45, 46, 47, 48, 49,
      ]),
    ],
    [1, Array.from({ length: 11 }, (_, k) => 50 + k)],
  ]) {
    const center = j ? 1.64 : 0.48;
    box(charcoal, 12.74, 1.31, center, 0.33, 0.63, 1.04);
    sign(j ? "VELO" : "ZYN", 12.562, 1.861, center, 0.98, 0.121, {
      bg: j ? "#161d27" : "#ecf7ff",
      col: j ? "#fff" : "#174478",
      ry: -Math.PI / 2,
    });
    for (let row = 0; row < 4; row++) {
      const y = 1.35 + row * 0.11;
      box(aluminium, 12.55, y, center, 0.245, 0.011, 1.01);
      box(charcoal, 12.427, y, center, 0.021, 0.023, 1.02);
      for (let col = 0; col < 11; col++) {
        const z = center + (col - 5) * 0.089,
          i = ids[(col + row * 11) % ids.length];
        for (let k = 0; k < 5; k++)
          put(i, 12.45 + k * 0.022, y + 0.012, z, -Math.PI / 2);
        box(charcoal, 12.54, y + 0.01, z + 0.043, 0.208, 0.036, 0.005);
      }
    }
    sign(
      "WARNING: This product contains nicotine. Nicotine is an addictive chemical.",
      12.408,
      1.303,
      center,
      1.02,
      0.05,
      { bg: "#fff", col: "#14181f", ry: -Math.PI / 2 },
    );
  }
  // Individual cigarette packs, full-size cartons and sliding packs in the neighboring bays.
  for (let j = 0; j < 4; j++) {
    const z = [-1.32, -0.39, 2.65, 3.59][j];
    const c = ["#b72320", "#bd8730", "#00858e", "#1f825b"][j];
    const name = ["Marlboro", "Camel", "American Spirit", "Newport"][j];
    box(charcoal, 12.78, 0.89, z, 0.37, 1.6, 0.9);
    sign(name, 12.562, 2.37, z, 0.85, 0.154, {
      bg: c,
      col: "#fff",
      font: "Georgia",
      ry: -Math.PI / 2,
    });
    for (let row = 0; row < 9; row++) {
      const y = 0.982 + row * 0.144;
      box(charcoal, 12.55, y, z, 0.23, 0.026, 0.9);
      for (let k = 0; k < 12; k++) {
        const at = z + (k - 5.5) * 0.071;
        box("#f4f1ea", 12.48, y + 0.027, at, 0.072, 0.108, 0.065);
        box(
          row % 4 === 1 ? "#acb9c6" : c,
          12.477,
          y + 0.099,
          at,
          0.076,
          0.036,
          0.065,
        );
        box("#433934", 12.442, y + 0.071, at, 0.005, 0.007, 0.044);
        box("#c99b54", 12.441, y + 0.084, at, 0.005, 0.011, 0.015);
      }
    }
  }
  for (let j = 0; j < 6; j++)
    for (let row = 0; row < 3; row++) {
      box(
        row === 2 ? "#273848" : "#e7e2d5",
        12.68,
        0.916 + row * 0.111,
        0.15 + j * 0.328,
        0.22,
        0.106,
        0.315,
      );
      box(
        "#8d3023",
        12.566,
        0.937 + row * 0.111,
        0.15 + j * 0.328,
        0.014,
        0.03,
        0.302,
      );
    }
}
export function stockMarket(G, r, box, block, sign, addGeometry,deliverWorms) {
  const tags = [],
    doors = [],
    shelves = [],
    stock = new Map();
  const blue = "#052c60",
    steel = "#d4dde2",
    black = "#192029";
  // Each SKU shares one geometry across its shelf facings.
  function put(i, x, y, z, ry = 0) {
    const list = stock.get(i) || [];
    stock.set(i, list);
    list.push({ x, y, z, ry });
  }
  // Stock the existing tackle counter alongside the minnow tanks.
  shelves.push({
    x: -11.3,
    z: -3.3,
    len: 1,
    ids: [74],
    title: "BAIT AND TACKLE",
  });
  for (let col = -1; col <= 1; col++)
    for (let row = -1; row <= 1; row++)
      put(74, -11.3 + row * 0.178, 1, -3.3 + col * 0.204, Math.PI / 2);
  const displays=fixtures(G,put);
  const aisleNames = [
    "SNACKS",
    "CANDY",
    "CHIPS",
    "TRAIL MIX",
    "CANDY & COMBOS",
  ];
  for (const [j, [x, z, len]] of [
    [-4.6, -3.2, 5.2],
    [-1.6, -3.2, 5.2],
    [1.4, -3.2, 5.2],
    [4.4, -3.2, 5.2],
    [4.6, 3.4, 3],
    [-3.4, 3.2, 3],
  ].entries()) {
    const group = [0, 1, 2, 3, 0, 4][j],
      ids =
        group === 4 ? [70, 71, 72, 73] : [0, 1, 2, 3].map((k) => 4 * group + k);
    shelves.push({ x, z, len, ids, title: aisleNames[group] });
    sign(aisleNames[group], x, 1.54, z + len / 2 + 0.465, 0.65, 0.16, {
      bg: "#ffcd15",
      col: blue,
    });
    for (let row = 0; row < 4; row++) {
      const h = 0.204 + row * 0.36,
        d = 0.34 - row * 0.045,
        n = Math.floor(len / 0.18);
      // a white rail along every shelf front holds the price tags
      for (const side of [-1, 1]) {
        box("#dcdedd", x + side * (d - 0.004), h - 0.042, z, 0.012, 0.04, len);
        box("#aeb3b6", x + side * (d - 0.008), h - 0.006, z, 0.01, 0.022, len);
      }
      for (const side of [-1, 1])
        for (let k = 0; k < n; k++) {
          const at = z - len / 2 + ((k + 0.5) * len) / n;
          const id=ids[(row+Math.floor(k/4))%4],info=foodInfo(id);
          if(info.h<.11 || (info.h>.14 && (group===3||group===4||row>=2))){
            displays.lane(id,x,h,at,side,d,info,info.h>.14);
          }else put(id,x+side*(d-.054),h,at,side*Math.PI/2);
          if (k % 4 === 1)
            tags.push([ids[(row + Math.floor(k / 4)) % 4], x + side * (d + 0.004), h - 0.022, at, (side * Math.PI) / 2]);
        }
      if (j < 4)
        for (let k = -1; k <= 1; k++)
          put(ids[row], x + 0.187 * k, 0.185 + row * 0.32, -0.113);
    }
  }
  displays.finish();
  box("#202630", -1, 0, -8.45, 17, 2.52, 0.24);
  block(-1, -8.13, 17, 0.99);
  const glass = new T.MeshPhysicalMaterial({
    transparent: true,
    opacity: 0.1,
    color: 0xdff2f7,
    roughness: 0.03,
    ior: 1.9,
    depthWrite: false,
  });
  const frame = new T.MeshStandardMaterial({ color: 0x23272c, roughness: 0.34, metalness: 0.65 }),
    seal = new T.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.95 }),
    led = new T.MeshBasicMaterial({ color: "#eefaff" });
  const part = (g, m, x, y, z, w, h, d) => {
    let b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    g.add(b);
    return b;
  };
  box(black, -1, 0, -8.04, 17, 0.17, 0.86);
  box(black, -1, 2.405, -8.04, 17, 0.134, 0.85);
  const strips = [],
    solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.5 });
  // joins still parts into one piece, with their colors moved onto the shape
  const join = (list, m, paint) => {
    const q = list.map((b) => {
      b.updateMatrix();
      const g = b.geometry.toNonIndexed().applyMatrix4(b.matrix);
      g.deleteAttribute("uv");
      if (paint) {
        const c = b.material.color,
          a = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i);
        g.setAttribute("color", new T.BufferAttribute(a, 3));
      }
      return g;
    });
    return new T.Mesh(mergeGeometries(q), m);
  };
  for (let j = 0; j < 17; j++) {
    const x = j - 9,
      start = [
        30, 30, 28, 24, 25, 26, 27, 20, 21, 22, 23, 16, 17, 18, 19, 29, 31,
      ][j],
      ids = [
        start,
        [31, 31, 24, 28, 27, 29, 25, 21, 22, 23, 20, 19, 16, 17, 18, 26, 30][j],
      ];
    // Separate facings for each edition, with the original energy lines still in stock.
    if (start === 17) ids.splice(0, ids.length, 17, 62, 63, 64, 65, 66, 67);
    if (start === 18) ids.splice(0, ids.length, 68, 69, 18);
    const hinge = new T.Group();
    hinge.userData.move = 1;
    hinge.position.set(x - 0.48, 0, -7.61);
    G.add(hinge);
    const door = {
      hinge,
      x,
      ids,
      title: start === 18 ? "C4 & CELSIUS" : items[start][0],
      angle: 0,
      open: false,
    };
    doors.push(door);
    part(hinge, glass, 0.48, 1.27, 0, 0.92, 2.22, 0.012).renderOrder = 6;
    // rubber seal behind the frame, white liner, and light strips that really light the shelves
    for (const a of [0.018, 0.942]) part(hinge, seal, a, 1.27, -0.031, 0.04, 2.33, 0.012);
    for (const y of [0.12, 2.42]) part(hinge, seal, 0.48, y, -0.031, 0.95, 0.07, 0.012);
    box("#e8edef", x, 0.18, -8.325, 0.98, 2.2, 0.012);
    for (const e of [-1, 1]) {
      const strip = new T.Mesh(new T.BoxGeometry(0.013, 2.1, 0.016), led);
      strip.position.set(x + e * 0.436, 1.27, -7.7);
      strips.push(strip);
      (r.lamps ??= []).push([x + e * 0.4, 1.9, -7.7, 0.13, 0.1, 0.1], [x + e * 0.4, 0.8, -7.7, 0.13, 0.1, 0.1]);
    }
    for (const a of [0.018, 0.942])
      part(hinge, frame, a, 1.27, 0, 0.036, 2.35, 0.052);
    for (const y of [0.12, 2.42])
      part(hinge, frame, 0.48, y, 0, 0.96, 0.074, 0.052);
    const handle = new T.MeshStandardMaterial({
      color: 0x42464a,
      metalness: 0.46,
      roughness: 0.24,
    });
    part(hinge, handle, 0.874, 1.24, 0.083, 0.032, 0.87, 0.037);
    for (const y of [0.84, 1.64])
      part(hinge, handle, 0.874, y, 0.052, 0.036, 0.057, 0.078);
    for (const y of [0.22, 2.32])
      part(hinge, frame, 0.042, y, 0.048, 0.075, 0.08, 0.046);
    {
      const still = hinge.children.filter((b) => b.material !== glass);
      hinge.remove(...still);
      hinge.add(join(still, solid, true));
    }
    box(black, x - 0.5, 0.04, -8.02, 0.04, 2.42, 0.73);
    box("#effaff", x, 2.36, -7.74, 0.92, 0.031, 0.054);
    for (const side of [-1, 1]) {
      box("#ebfaff", x + side * 0.436, 0.174, -7.725, 0.013, 2.214, 0.016);
      box("#647480", x + side * 0.451, 0.16, -7.786, 0.017, 2.22, 0.073);
    }
    for (let j = 0; j < 5; j++)
      box("#485361", x, 0.026 + j * 0.025, -7.602, 0.89, 0.006, 0.015);
    for (let row = 0; row < 7; row++) {
      const y = 0.193 + 0.303 * row;
      box(steel, x, y, -8.01, 0.958, 0.026, 0.627);
      box(black, x, y - 0.015, -7.69, 0.94, 0.045, 0.028);
      const i =
        ids.length > 2
          ? ids[row % ids.length]
          : ids[row === 0 || row === 2 || row === 6 ? 1 : 0];
      for (let k = -1; k <= 1; k++) {
        tags.push([ids.length > 2 ? ids[row % ids.length] : ids[row === 0 || row === 2 || row === 6 ? 1 : 0], x + k * 0.289, y + 0.004, -7.673, 0]);
      }
      for (let k = -5; k <= 5; k++)
        box("#ced4d7", x + k * 0.082, y + 0.026, -7.95, 0.002, 0.014, 0.51);
      for (let k = -5; k <= 5; k++)
        for (let a = 0; a < 2; a++)
          put(i, x + k * 0.082, y + 0.013, -7.778 - 0.098 * a);
    }
  }
  G.add(join(strips, led));
  casework(box);
  const zone=coldRoom(G,box,block,sign,put,addGeometry);
  counter(box, sign, put);
  priceTags(G, tags, items, (draw, w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  });
  let ready = false;
  const api = shopping(G, doors, shelves, stock, () => ready, deliverWorms,zone);
  async function install() {
    let t = performance.now();
    // a few products at a time, so the picture never waits for the shelves. With someone in the store the shelves come first:
    // every pause costs a whole frame, and on a slow device a hundred of those is minutes of empty shelves
    const rest = async () => {
      if (performance.now() - t < (near ? 90 : 4)) return;
      await new Promise((f) => setTimeout(f, 10));
      t = performance.now();
    };
    // on the shelf as soon as it is there, lit by the room like the rest
    const show = (m) => {
      for (const q of [].concat(m.material)) if (q.emissiveIntensity === 0.36) q.emissiveIntensity = 0.07;
      G.add(m);
      lightAll(m);
      window.WORLD?.pool?.single?.(m);
    };
    const trimBatches = new Map(),
      o = new T.Object3D();
    for (const [i, list] of stock) {
      await rest();
      let model;
      try {
        model = fewer(packageModel(i));
      } catch (e) {
        // one product without its picture is out of stock, the others are not
        console.warn("no picture", name(i), e);
        for (const unit of list) unit.original = [];
        continue;
      }
      const m = new T.InstancedMesh(...model, list.length);
      m.userData.keep = 1;
      m.name = name(i);
      list.forEach((unit, j) => {
        const { x, y, z, ry } = unit;
        Object.assign(unit, { mesh: m, j, extra: [] });
        o.position.set(x, y, z);
        o.rotation.set(0, ry, 0);
        o.updateMatrix();
        m.setMatrixAt(j, o.matrix);
        trim(i, (kind, u, v, w, rad, h, c, vertical) => {
          const group = trimBatches.get(kind) || [];
          trimBatches.set(kind, group);
          const a = new T.Object3D();
          a.position.set(u, v, w);
          a.scale.set(
            rad,
            kind === "disc" ? h : kind === "tab" ? rad : h / 0.025,
            rad,
          );
          if (vertical) a.rotation.x = Math.PI / 2;
          a.updateMatrix();
          group.push([a.matrix.premultiply(o.matrix), c, unit]);
        });
      });
      show(m);
    }
    for (const [kind, entries] of trimBatches) {
      await rest();
      const m = new T.InstancedMesh(
        trimShape(kind),
        new T.MeshStandardMaterial({ emissive: 0x121212, roughness: 0.34 }),
        entries.length,
      );
      m.userData.keep = 1;
      entries.forEach(([matrix, color, unit], j) => {
        m.setMatrixAt(j, matrix);
        m.setColorAt(j, new T.Color(color));
        unit.extra.push([m, j]);
      });
      show(m);
    }
    ready = true;
  }
  let started = null,
    near = false;
  const begin = () =>
    (started ??= loadPackages()
      .then(install)
      .catch((error) => {
        // nothing has gone on the shelves yet, so it can simply be asked for again
        console.error(error);
        ready = "failed";
        setTimeout(() => (started = null), 4000);
      }));
  return {
    begin,bag:api.bag,tap: api.tap,
    update(u, v, dt) {
      near = Math.abs(u) < 16 && Math.abs(v) < 12;
      if (Math.abs(u) < 36 && Math.abs(v) < 36) begin();
      api.update(u, v, dt);
    },
  };
}
// Each page load is a fresh game session. Transactions use integer cents only.
function shopping(G, doors, shelves, stock, loaded, deliverWorms,zone) {
  const panel = document.createElement("aside");
  panel.id = "bay-store";
  panel.hidden = true;
  panel.setAttribute("aria-label", "On the Run shopping");
  document.body.append(panel);
  const style = document.createElement("style");
  style.textContent = `
 #bay-store{position:fixed;z-index:24;left:14px;bottom:108px;width:min(296px,calc(100vw - 28px));max-height:54vh;overflow:auto;background:#092958f5;color:white;padding:12px;border-radius:13px;box-shadow:0 5px 26px #0004;font:600 13px/1.35 system-ui;touch-action:pan-y}
 #bay-store button{display:flex;align-items:center;justify-content:space-between;gap:6px;background:white;color:#102547;border:none;border-radius:7px;font:650 13px/1.2 system-ui;width:100%;padding:9px;margin-top:5px;text-align:left;cursor:pointer}
 #bay-store button:hover{background:#dceffc}
 #bay-store .primary{background:#ffcf26}
 #bay-store .head{display:flex;justify-content:space-between;color:#ffda55;letter-spacing:.04em}
 #bay-store small{display:block;color:#dfebff;font-size:12px;margin-top:6px}
 #bay-store img{height:33px;width:28px;object-fit:fill;border-radius:2px}
 #bay-store strong{flex:1}
 @media(max-width:650px),(max-height:550px){#bay-store{left:5px;bottom:94px;width:min(226px,59vw);max-height:44vh;padding:8px}#bay-store button{font-size:11px;padding:6px}#bay-store img{width:18px;height:23px}}
 `;
  document.head.append(style);
  const provisions=createBag();
  let busy = false,
    cart = [],
    bag = [],
    active = null,
    review = false,
    message = "";
  let tins = false,
    seen = false;
  const checkout = {
      title: "CHECKOUT",
      ids: items.map((_, i) => i).slice(32, 62),
    },
    hall = { title: "ON THE RUN" };
  const total = () => cart.reduce((v, i) => v + items[i][3], 0);
  const held = [];
  const hideUnit = (unit, hide) => {
    const update = (mesh, j) => {
      if (hide) {
        const matrix = new T.Matrix4();
        mesh.getMatrixAt(j, matrix);
        unit.original.push([mesh, j, matrix]);
        mesh.setMatrixAt(j, new T.Matrix4().makeScale(0, 0, 0));
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    if (!hide) {
      for (const [m, j, matrix] of unit.original) {
        m.setMatrixAt(j, matrix);
        m.instanceMatrix.needsUpdate = true;
      }
      unit.original = null;
      return;
    }
    unit.original = [];
    update(unit.mesh, unit.j);
    for (const [m, j] of unit.extra) update(m, j);
  };
  let uNow = 0,
    vNow = 0;
  function nearest(i, ray) {
    let best = null,
      dist = Infinity;
    for (const unit of stock.get(i)) {
      if (unit.original) continue;
      const { x, y, z } = unit;
      if (
        active !== checkout && !active.cold &&
        (active.hinge
          ? Math.abs(x - active.x) > 0.48
          : Math.abs(x - active.x) > 0.4 ||
            Math.abs(z - active.z) > active.len / 2 + 0.48)
      )
        continue;
      const center = new T.Vector3(x, y + height(i) * 0.5, z);
      const score = ray
        ? ray.distanceSqToPoint(center) +
          0.00025 * ray.origin.distanceTo(center)
        : Math.hypot(x - uNow, z - vNow) + Math.abs(1.42 - y) * 0.08;
      if (score < dist) {
        dist = score;
        best = unit;
      }
    }
    return { best, dist };
  }
  function add(i, unit = nearest(i).best) {
    if (busy || !active?.ids.includes(i)) return;
    if (total() + items[i][3] > stash.cash) {
      message = "Not enough game cash";
      render();
      return;
    }
    if (!unit) {
      message = "Out of stock here";
      render();
      return;
    }
    const take = () => {
        hideUnit(unit, true);
        held.push(unit);
        cart.push(i);
        message = name(i) + " added";
        tins = false;
      },
      done = () => {
        busy = false;
        panel.hidden = !active;
        render();
      };
    // tins and tubs behind a counter are handed over; everything else he takes himself
    if (!hands.grab || active === checkout) {
      take();
      done();
      return;
    }
    busy = true;
    panel.hidden = true;
    const mesh = new T.Group();
    mesh.add(new T.Mesh(...packageModel(i)));
    lightAll(mesh);
    hands.grab({ G, door: active.hinge ? active : null, unit, h: height(i), mesh, take, done });
  }
  function toggle(d) {
    d.open = !d.open;
    review = false;
    message = "";
    render();
  }
  function pay() {
    if (active !== checkout || !cart.length || total() > stash.cash) return;
    const price = total();
    stash.cash -= price;
    held.length = 0;
    const worms = 12 * cart.filter((i) => items[i][4] === "bait").length;
    bag.push(...cart);
    for (const i of cart)
      if (items[i][4] !== "bait")
        addFood({ ...provisions.item(i>=fountainStart?fountainId(i-fountainStart):i),name: name(i), img: () => picture(i), note: "From On the Run" });
    cart = [];
    if (worms) deliverWorms(worms);
    hands.pay?.();
    message = "Paid " + money(price) + " • " + bag.length + " in your bag";
    review = false;
    render();
  }
  const fountain={title:"FOUNTAIN • 20 OZ"};
  let ice=false;
  const valve=(j)=>{
    if(active!==fountain||busy||review)return;
    if(taps[j].name==='ICE'){ice=!ice;message=ice?'Ice on':'Ice off';render();return}
    const id=fountainStart+j+(ice?10:0);
    if(total()+items[id][3]>stash.cash){message='Not enough game cash';render();return}
    busy=true;message='Filling '+taps[j].name+'…';render();
    G.service.fill(id-fountainStart,()=>{
      busy=false;
      if(active!==fountain||uNow>=-10.5||vNow<-.15||vNow>2.77){message='';render();return}
      held.push(null);cart.push(id);message=name(id)+' added';render();
    });
  };
  function selectTap(ray){
    const r=ray.clone().applyMatrix4(G.matrixWorld.clone().invert());
    if(r.direction.x>-.15)return null;
    const a=(-12.54-r.origin.x)/r.direction.x;
    if(a<0)return null;
    const z=r.origin.z+a*r.direction.z,j=Math.round((2.38-z)/.24);
    if(!taps[j]||Math.abs(r.origin.y+a*r.direction.y-1.586)>.65)return null;
    const t=taps[j];
    return {unit:t,verb:t.name==='ICE'?(ice?'Remove ':'Add '):'Fill ',name:t.name,
      price:t.name==='ICE'?'':money(items[fountainStart+j][3]),off:0,
      at:new T.Vector3(-12.54,1.58,t.z).applyMatrix4(G.matrixWorld),take:()=>valve(j)};
  }
  panel.stationDoors=()=>G.service.near(uNow,vNow).map(d=>({
    id:d,label:(d.goal===0?'Open ':'Close ')+d.name,
    at:new T.Vector3(T.MathUtils.clamp(uNow,d.x-.31,d.x+.31),1.54,d.z).applyMatrix4(G.matrixWorld),toggle:()=>G.service.toggle(d)
  }));
  function render() {
    panel.replaceChildren();
    if (!active) return;
    if (loaded() !== true) {
      panel.textContent =
        loaded() === "failed"
          ? "The stock did not load. Trying again…"
          : "Stocking shelves…";
      return;
    }
    function line(text, cls = "") {
      let a = document.createElement("small");
      a.className = cls;
      a.textContent = text;
      panel.append(a);
      return a;
    }
    function btn(txt, fn, cls = "", i = null, right = "") {
      const b = document.createElement("button");
      b.type = "button";
      b.className = cls;
      if (i !== null) {
        b.append(picture(i));
      }
      const t = document.createElement("strong");
      t.textContent = txt;
      b.append(t, document.createTextNode(right));
      b.onclick = fn;
      panel.append(b);
      return b;
    }
    line(active.title + "   ·   " + money(stash.cash) + " game cash", "head");
    if (message) line(message).setAttribute("role", "status");
    function product(i) {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:stretch;gap:4px";
      const plus = btn(name(i), () => add(i), "", i, "+ " + money(items[i][3]));
      const view = btn("3D", () =>
        inspect(i, name(i), money(items[i][3]), () => add(i)),
      );
      view.setAttribute("aria-label", "Inspect " + name(i));
      view.title = "Inspect and rotate";
      view.style.width = "41px";
      row.append(plus, view);
      panel.append(row);
    }
    if (active === checkout && tins) {
      btn(
        "Back to checkout",
        () => {
          tins = false;
          render();
        },
        "primary",
      );
      line("Single cans • Contains nicotine, an addictive chemical.");
      for (const i of checkout.ids) product(i);
      panel.scrollTop = 0;
      return;
    }
    if (active === checkout || review) {
      if (cart.length) {
        for (const i of new Set(cart))
          btn(
            cart.filter((k) => k === i).length + " × " + name(i),
            () => {
              const unit=held.splice(cart.indexOf(i), 1)[0];if(unit)hideUnit(unit,false);
              cart.splice(cart.indexOf(i), 1);
              message = "";
              render();
            },
            "",
            i,
            "−",
          );
        if (active === checkout) btn("Pay " + money(total()), pay, "primary");
        else line("Take your basket to PAY HERE on the right as you enter.");
      } else if (!bag.length) line("Pick up snacks or drinks before paying.");
      if (active === checkout)
        btn("Ask cashier for ZYN or VELO", () => {
          tins = true;
          render();
        });
      if (bag.length) {
        line("PURCHASED");
        for (const i of new Set(bag))
          line(bag.filter((k) => k === i).length + " × " + name(i));
      }
      if (active !== checkout)
        btn("Continue shopping", () => {
          review = false;
          render();
        });
    } else {
      if(active===fountain)for(const [j,t] of taps.entries()){
        const toggle=t.name==='ICE';
        const b=btn(toggle?(ice?'Remove ice':'Add ice'):t.name,()=>valve(j),'',null,toggle?(ice?'On':'Off'):money(items[fountainStart+j][3]));
        b.disabled=busy;
      }
      if(active.cold)line("Walk to another rack for more choices.");
      if (active.hinge) line("Pick a drink and he will get it out.");
      if (active.ids)
        for (const i of active.ids) product(i);
      if(active===hall&&uNow>6&&vNow< -4.5)line("Walk through the sliding doors for beer and hard seltzer.");
      else if (active === hall && !cart.length)
        line("Approach a shelf or a fridge to shop.");
      if (cart.length || bag.length)
        btn(
          "Basket (" + cart.length + ")  ·  " + money(total()),
          () => {
            review = true;
            message = "";
            render();
          },
          active.hinge ? "" : "primary",
        );
      if (cart.length) line("Pay at the counter under the yellow sign.");
    }
  }
  function update(u, v, dt) {
    uNow = u;
    vNow = v;
    G.service.update(u,v,dt);
    const inside = Math.abs(u) < 13.7 && Math.abs(v) < 8.7;
    const rack = shelves.find(
      (a) => Math.abs(u - a.x) < 1.37 && Math.abs(v - a.z) < a.len / 2 + 0.77,
    );
    const cooler =
      inside && !(u>6.1&&v> -6.38&&v< -4.72) && v < (rack ? -5.91 : -5) && u >= -9.5 && u < 7.5
        ? doors[Math.floor(u + 9.5)]
        : null;
    const room=zone(u,v,dt);
    const next = !inside
      ? null
      : u< -10.5 && u> -12.5 && v> -.15 && v<2.77 ? fountain
      : u > 6.82 && u < 9.15 && v > -2.4 && v < 4.85
        ? checkout
        : room || cooler || rack || hall;
    if (!busy && (next !== active || seen !== loaded())) {
      seen = loaded();
      tins = false;
      if (active?.hinge) active.open = false;
      active = next;
      message = "";
      review = false;
      panel.hidden = !active;panel.scrollTop=0;
      render();
    }
    for (const d of doors) {
      const end = d.open ? -1.43 : 0;
      if (d.angle === end) continue;
      d.angle += (end - d.angle) * Math.min(1, dt * 11);
      if (Math.abs(d.angle - end) < 0.005) d.angle = end;
      d.hinge.rotation.y = d.angle;
      d.hinge.updateMatrix();
      d.hinge.updateMatrixWorld(true);
    }
  }
  // A tap in the world uses the same local coordinate system as the doors.
  function tap(ray) {
    if(active===fountain&&!review){
      const pick=selectTap(ray);if(pick){pick.take();return true}
    }
    if (loaded() !== true || !active || !active.ids || review) return false;
    const r = ray.clone().applyMatrix4(G.matrixWorld.clone().invert()),
      o = r.origin,
      d = r.direction;
    if (active.hinge) {
      const t = (-7.65 - o.z) / d.z;
      if (!(t > 0 && t < 2.4)) return false;
      const x = o.x + d.x * t,
        y = o.y + d.y * t;
      if (y < 0.1 || y > 2.48 || Math.abs(x - active.x) > 0.5) return false;
      if (!active.open) {
        toggle(active);
        return true;
      }
    }
    let selected = null,
      minimum = active === checkout ? 0.0025 : 0.014;
    for (const i of active.ids) {
      const { best, dist } = nearest(i, r);
      if (best && dist < minimum) {
        selected = [i, best];
        minimum = dist;
      }
    }
    if (!selected) return false;
    if (active === checkout)
      inspect(
        selected[0],
        name(selected[0]),
        money(items[selected[0]][3]),
        () => add(...selected),
      );
    else add(...selected);
    return true;
  }
  // The one thing on the shelf closest to where you look, for the line of text beside it (hud.js).
  panel.pick = (ray) => {
    if(active===fountain&&!review&&!busy)return selectTap(ray);
    if (loaded() !== true || busy || !active?.ids || active === checkout || review) return null;
    const r = ray.clone().applyMatrix4(G.matrixWorld.clone().invert());
    let pick = null,
      least = Infinity;
    for (const i of active.ids) {
      const { best, dist } = nearest(i, r);
      if (best && dist < least) {
        pick = [i, best];
        least = dist;
      }
    }
    if (!pick) return null;
    const [i, unit] = pick,
      at = new T.Vector3(unit.x, unit.y + height(i) * 0.5, unit.z).applyMatrix4(G.matrixWorld);
    return { name: name(i), price: money(items[i][3]), at, unit, off: least, take: () => add(i, unit) };
  };
  // The two tills on the checkout counter, for the line of text beside them.
  panel.till = () => [-0.6, 3].map((v) => new T.Vector3(9.2, 1.42, v).applyMatrix4(G.matrixWorld));
  return { update, tap,bag:provisions };
}
