import * as T from "three";
import { addFood } from "../stash.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bag, carton, bottle, can as canShape, label, priceTags } from "./look/goods.js";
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
const money = (n) => "$" + (n / 100).toFixed(2),
  name = (i) => items[i][0] + " " + items[i][1];
function art(c, i) {
  const [brand, flavor, color] = items[i];
  const rect = (t, x, y, w, h) => {
    c.fillStyle = t;
    c.fillRect(x, y, w, h);
  };
  const oval = (t, x, y, w, h) => {
    c.fillStyle = t;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 7);
    c.fill();
  };
  const text = (t, label, y, font, w = 224) => {
    c.fillStyle = t;
    c.textAlign = "center";
    c.font = font;
    c.fillText(label, 128, y, w);
  };
  rect(color, 0, 0, 256, 256);
  if (i < 16) {
    if (i === 0) {
      rect("#f0dec1", 0, 134, 256, 85);
      oval("#591218", 128, 83, 106, 56);
      oval("#fff9db", 128, 82, 100, 51);
      text("#98111a", brand, 105, "italic bold 74px Georgia");
    } else if (i === 4) {
      rect("#143d8a", 12, 61, 232, 74);
      rect("white", 17, 66, 222, 64);
      text("#243391", "SNICKERS", 117, "italic 900 50px Arial", 209);
    } else if (i === 1) {
      c.strokeStyle = "#ffb32c";
      c.lineWidth = 9;
      c.stroke(new Path2D("M34 55L211 28L155 165Z"));
      text("white", brand, 108, "italic 900 59px Arial");
    } else {
      if ([2, 8, 10].includes(i)) {
        oval("#ffce1d", 128, 85, 89, 65);
        oval("#dd2027", 128, 88, 108, 39);
      }
      c.shadowColor = "#20141b";
      c.shadowOffsetY = 4;
      c.shadowBlur = 3;
      text(
        [3, 5, 9, 13].includes(i) ? "#ffe43c" : "white",
        brand,
        105,
        "italic 900 58px Arial",
      );
      c.shadowBlur = c.shadowOffsetY = 0;
    }
    rect(i === 0 ? "#891723" : "#171821ba", 0, 133, 256, 31);
    text("white", flavor.toUpperCase(), 155, "bold 19px Arial");
    for (let j = 0; j < 5; j++) {
      c.save();
      c.translate(43 + j * 42, 196 + 8 * Math.sin(j * 4));
      c.rotate(j * 0.7);
      if (!i) {
        c.lineWidth = 7;
        for (let k = -1; k <= 1; k += 2) {
          c.strokeStyle = k > 0 ? "#d6822a" : "#9a4619";
          c.stroke(new Path2D("M-28 0 Q-15 " + 18 * k + " 0 0 T28 0"));
        }
      } else if ([4, 5, 12, 14].includes(i))
        rect(j % 2 ? "#77371a" : "#55280e", -17, -12, 38, 28);
      else if ([6, 7, 15].includes(i))
        oval(
          ["#e92d17", "#ffd000", "#33a743", "#0068ae", "#8b42a3"][j],
          0,
          0,
          17,
          16,
        );
      else {
        oval("#a25c1c", 0, 0, 27, 15);
        oval(i === 9 ? "#db3520" : "#f5ac35", 0, -3, 26, 14);
      }
      c.restore();
    }
    for (let x = 0; x < 256; x += 6)
      for (const y of [3, 241]) rect("#fff5", x, y, 2, 12);
  } else {
    const dark = [18, 19, 28].includes(i);
    if (i === 16 || i === 19) {
      for (let j = -1; j <= 1; j++) {
        c.save();
        c.translate(128 + 43 * j, 39);
        c.fillStyle = i === 16 ? "#9deb21" : "#82848c";
        c.fill(new Path2D("M-22 0 L9 9 L4 43 L10 39 L0 109 L-8 55 L-13 59 Z"));
        c.restore();
      }
      text(dark ? "#38393e" : "white", "MONSTER", 180, "bold 43px Georgia");
    } else if (i === 17) {
      rect("#c9ceda", 0, 0, 128, 128);
      rect("#c9ceda", 128, 128, 128, 128);
      oval("#ffcf13", 128, 137, 46, 44);
      for (const x of [76, 180]) oval("#d62134", x, 138, 47, 18);
      text("white", "Red Bull", 91, "900 52px Arial");
      text("#dc1020", "Red Bull", 89, "900 50px Arial");
    } else if (i >= 20 && i <= 23) {
      rect("#d9d9d5", 0, 0, 256, 256);
      text("#12151b", "G", 180, "italic 900 195px Arial");
      c.fillStyle = "#fa6613";
      c.fill(new Path2D("M140 64H184L146 107H168L96 158L120 119H101Z"));
      rect(color, 0, 187, 256, 69);
    } else if (i === 25) {
      oval("white", 128, 122, 92, 92);
      c.beginPath();
      c.arc(128, 122, 84, Math.PI, 2 * Math.PI);
      c.fillStyle = "#e32634";
      c.fill();
      text("#12131a", "PEPSI", 147, "900 56px Arial", 162);
    } else {
      text(
        i === 28 ? "#ca1220" : dark ? "#222" : "white",
        brand,
        145,
        i === 24 ? "italic bold 66px Georgia" : "italic 900 62px Arial",
      );
      if (i === 18) rect("#ff911a", 0, 153, 256, 13);
    }
    if (i !== 25)
      text(
        dark ? "#292830" : "white",
        flavor.toUpperCase(),
        221,
        "bold 21px Arial",
      );
  }
  const g = c.createLinearGradient(0, 0, 256, 0);
  ["#0005", "#fff2", "#fff0", "#0001", "#0005"].forEach((v, j) =>
    g.addColorStop(j / 4, v),
  );
  rect(g, 0, 0, 256, 256);
}
function picture(draw, w = 256, h = 256) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
const groups = [
  [
    "ZYN",
    [
      "Cool Mint",
      "Peppermint",
      "Wintergreen",
      "Spearmint",
      "Menthol",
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
    "ZYN ULTRA",
    [
      "Citrus Zest",
      "Wintergreen Blast",
      "Peppermint Frost",
      "Arctic Mint",
      "Fresh Spearmint",
      "Menthol Ice",
      "Signature Smooth",
      "Chill Mist",
    ],
  ],
  [
    "VELO",
    [
      "Mint",
      "Citrus",
      "Wintergreen",
      "Spearmint",
      "Cinnamon",
      "Dragon Fruit",
      "Citrus Burst",
      "Black Cherry",
      "Peppermint",
      "Coffee",
    ],
  ],
  [
    "VELO PLUS",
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
      "Smooth Tobacco",
    ],
  ],
];
function counter(G, box) {
  // The back counter is a display only, outside the self-service inventory.
  const palette = [
    "#148ac2",
    "#3958b3",
    "#139482",
    "#56ab63",
    "#548686",
    "#b83834",
    "#e3ab23",
    "#704131",
    "#54aecf",
    "#697280",
    "#9e2847",
    "#f89952",
    "#af469c",
  ];
  const display = picture(
    (c, w, h) => {
      c.fillStyle = "#142333";
      c.fillRect(0, 0, w, h);
      c.textAlign = "center";
      groups.forEach(([label, list], j) => {
        const x = (j % 2) * 1024,
          y = Math.floor(j / 2) * 355;
        c.fillStyle = j < 2 ? "#d5effb" : "#10212c";
        c.fillRect(x, y, 1024, 65);
        c.fillStyle = j < 2 ? "#164985" : "white";
        c.font = "900 53px Arial";
        c.fillText(label, x + 512, y + 52);
        list.forEach((v, i) => {
          const px = x + 78 + 145 * (i % 7),
            py = y + 128 + 140 * Math.floor(i / 7);
          c.beginPath();
          c.arc(px, py, 56, 0, 7);
          c.fillStyle = palette[i];
          c.fill();
          c.beginPath();
          c.arc(px, py, 46, 0, 7);
          c.fillStyle = j < 2 ? "white" : "#131a21";
          c.fill();
          c.fillStyle = j < 2 ? "#184584" : "white";
          c.font = "900 29px Arial";
          c.fillText(label.split(" ")[0], px, py + 6);
          c.font = "bold 16px Arial";
          c.fillStyle = "white";
          c.fillText(v, px, py + 76, 136);
        });
      });
      for (let j = 0; j < 17; j++) {
        const x = j * 120 + 5;
        c.fillStyle = "#f7f3e9";
        c.fillRect(x, 723, 113, 151);
        c.fillStyle = ["#b32c28", "#c49751", "#285f89", "#26796a"][j % 4];
        c.fillRect(x, 723, 113, 46);
        c.fillStyle = "#192433";
        c.font = "bold 20px Georgia";
        c.fillText(
          ["Marlboro", "Camel", "American Spirit", "Newport"][j % 4],
          x + 56,
          806,
          104,
        );
        c.fillStyle = "#333";
        c.fillRect(x + 8, 838, 96, 3);
        c.fillRect(x + 15, 846, 82, 3);
      }
      c.fillStyle = "white";
      c.font = "bold 31px Arial";
      c.fillText(
        "WARNING: This product contains nicotine. Nicotine is an addictive chemical.",
        1024,
        919,
      );
    },
    2048,
    939,
  );
  const panel = new T.Mesh(
    new T.PlaneGeometry(6.22, 2.85),
    new T.MeshBasicMaterial({ map: display, toneMapped: false }),
  );
  panel.position.set(12.86, 1.53, 1.2);
  panel.rotation.y = -Math.PI / 2;
  G.add(panel);
  for (const z of [-1.97, 1.2, 4.37])
    box("#111923", 12.86, 0.1, z, 0.21, 2.88, 0.067);
  for (const y of [0.12, 0.78, 1.63, 2.71, 2.96])
    box("#323a43", 12.85, y, 1.2, 0.2, 0.027, 6.35);
}
export function stockMarket(G, r, box, block, sign) {
  counter(G, box);
  const doors = [],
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
  const tags = [];
  const aisleNames = ["SNACKS", "CANDY", "CHIPS", "TRAIL MIX"];
  for (const [j, [x, z, len]] of [
    [-4.6, -3.2, 5.2],
    [-1.6, -3.2, 5.2],
    [1.4, -3.2, 5.2],
    [4.4, -3.2, 5.2],
    [4.6, 3.4, 3],
    [-3.4, 3.2, 3],
  ].entries()) {
    const group = [0, 1, 2, 3, 0, 1][j],
      ids = [0, 1, 2, 3].map((k) => 4 * group + k);
    shelves.push({ x, z, len, ids, title: aisleNames[group] });
    sign(aisleNames[group], x, 1.54, z + len / 2 + 0.465, 0.65, 0.16, {
      bg: "#ffcd15",
      col: blue,
    });
    for (let row = 0; row < 4; row++) {
      const h = 0.204 + row * 0.36,
        d = 0.34 - row * 0.045,
        n = Math.floor(len / 0.18);
      for (const side of [-1, 1]) {
        box("#dcdedd", x + side * (d - 0.004), h - 0.042, z, 0.012, 0.04, len);
        box("#aeb3b6", x + side * (d - 0.008), h - 0.006, z, 0.01, 0.022, len);
      }
      for (const side of [-1, 1])
        for (let k = 0; k < n; k++) {
          const at = z - len / 2 + ((k + 0.5) * len) / n;
          put(
            ids[(row + Math.floor(k / 4)) % 4],
            x + side * (d - 0.054),
            h,
            at,
            (side * Math.PI) / 2,
          );
          if (k % 4 === 1)
            tags.push([ids[(row + Math.floor(k / 4)) % 4], x + side * (d + 0.004), h - 0.022, at, (side * Math.PI) / 2]);
        }
      if (j < 4)
        for (let k = -1; k <= 1; k++)
          put(ids[row], x + 0.187 * k, 0.185 + row * 0.32, -0.113);
    }
  }
  box("#202630", -1, 0, -8.45, 17, 2.52, 0.24);
  block(-1, -8.13, 17, 0.99);
  // door glass: nearly clear, with the room mirrored in it
  const glass = new T.MeshPhysicalMaterial({ transparent: true, opacity: 0.1, color: 0xdff2f7, roughness: 0.03, metalness: 0, specularIntensity: 1, ior: 1.9, depthWrite: false });
  const frame = new T.MeshStandardMaterial({ color: 0x23272c, roughness: 0.34, metalness: 0.65 });
  const seal = new T.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.95 });
  const chrome = new T.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.2, metalness: 1 });
  const led = new T.MeshBasicMaterial({ color: "#eefaff" });
  const part = (g, m, x, y, z, w, h, d) => {
    let b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    g.add(b);
    return b;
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
    const hinge = new T.Group();
    hinge.userData.move = 1;
    hinge.position.set(x - 0.48, 0, -7.61);
    G.add(hinge);
    const door = {
      hinge,
      x,
      ids,
      title: items[start][0],
      angle: 0,
      open: false,
    };
    doors.push(door);
    part(hinge, glass, 0.48, 1.27, 0, 0.9, 2.22, 0.01).renderOrder = 6;
    // aluminum frame, rubber seal behind it, and a round bar handle on two posts
    for (const a of [0.018, 0.942]) {
      part(hinge, frame, a, 1.27, 0, 0.036, 2.35, 0.044);
      part(hinge, seal, a < 0.5 ? 0.044 : 0.916, 1.27, -0.012, 0.016, 2.24, 0.03);
      part(hinge, seal, a, 1.27, -0.028, 0.04, 2.33, 0.012);
    }
    for (const y of [0.12, 2.42]) {
      part(hinge, frame, 0.48, y, 0, 0.96, 0.074, 0.044);
      part(hinge, seal, 0.48, y < 1 ? 0.165 : 2.375, -0.012, 0.88, 0.016, 0.03);
      part(hinge, seal, 0.48, y, -0.028, 0.95, 0.07, 0.012);
    }
    {
      const bar = new T.Mesh(new T.CapsuleGeometry(0.0135, 0.68, 5, 14), chrome);
      bar.position.set(0.87, 1.24, 0.072);
      hinge.add(bar);
      for (const y of [0.95, 1.53]) {
        const post = new T.Mesh(new T.CylinderGeometry(0.009, 0.012, 0.058, 12).rotateX(Math.PI / 2), chrome);
        post.position.set(0.87, y, 0.045);
        hinge.add(post);
      }
    }
    // inside: white liner, a post between doors with a light strip on each side, a lamp along the top
    box("#e8edef", x, 0.1, -8.325, 0.98, 2.36, 0.012);
    box(black, x - 0.5, 0.04, -7.66, 0.045, 2.42, 0.05);
    box("#dfe5e8", x - 0.5, 0.04, -8.02, 0.012, 2.42, 0.66);
    for (const e of [-1, 1]) {
      const strip = new T.Mesh(new T.BoxGeometry(0.012, 2.1, 0.02), led);
      strip.position.set(x + e * 0.468, 1.27, -7.692);
      G.add(strip);
      (r.lamps ??= []).push([x + e * 0.4, 1.9, -7.7, 0.13, 0.1, 0.1], [x + e * 0.4, 0.8, -7.7, 0.13, 0.1, 0.1]);
    }
    {
      const top = new T.Mesh(new T.BoxGeometry(0.88, 0.02, 0.04), led);
      top.position.set(x, 2.375, -7.74);
      G.add(top);
    }
    for (let row = 0; row < 5; row++) {
      const y = 0.184 + 0.433 * row;
      // wire shelf with a clear price rail in front
      box(steel, x, y + 0.008, -7.70, 0.95, 0.008, 0.012);
      box(steel, x, y + 0.008, -8.31, 0.95, 0.008, 0.012);
      for (let q = -11; q <= 11; q++) box(steel, x + q * 0.0415, y + 0.006, -8.005, 0.004, 0.006, 0.61);
      box("#f2f4f4", x, y - 0.024, -7.688, 0.94, 0.036, 0.006);
      const i = ids[row === 0 || row === 4 ? 1 : 0];
      for (const q of [-0.3, 0.05, 0.36]) tags.push([i, x + q, y + 0.0, -7.683, 0]);
      for (let k = -3; k <= 3; k++)
        for (let a = 0; a < 2; a++)
          put(i, x + k * 0.123, y + 0.013, -7.79 - 0.144 * a);
    }
  }
  // every package is a real shape: pillow bags with crimped ends, molded bottles, cans with a rim and a pull tab
  const shapes = new Map(),
    shape = (k, f) => (shapes.has(k) || shapes.set(k, f()), shapes.get(k));
  const plastic = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.16, clearcoat: 0.8, clearcoatRoughness: 0.08 });
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.95 });
  for (const [i, list] of stock) {
    const [brand, flavor, col, price, type] = items[i],
      drink = i >= 16,
      tin = type === "can" || type === "slim",
      sport = type === "sport";
    const w = drink ? (type === "slim" ? 0.081 : 0.103) : 0.161,
      h = drink ? (tin ? 0.241 : 0.3) : 0.234;
    const tex = picture((c) => art(c, i)),
      soft = i < 12 && i !== 4 && i !== 5,
      mat = new T.MeshPhysicalMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: drink ? 0.24 : 0.03,
        roughness: drink ? (tin ? 0.3 : 0.42) : soft ? 0.3 : 0.5,
        metalness: tin ? 0.35 : 0,
        clearcoat: soft ? 0.35 : 0,
        clearcoatRoughness: 0.3,
      });
    tex.wrapS = drink ? T.RepeatWrapping : T.ClampToEdgeWrapping;
    const geom = drink
      ? shape("l" + type, () => label(w, tin ? h : 0.157, tin, type))
      : soft
        ? shape("bag" + (i % 3), () => bag(w, h, i % 3))
        : shape("box", () => carton(w, h, 0.089));
    const m = new T.InstancedMesh(geom, mat, list.length);
    m.userData.keep = 1;
    m.name = name(i);
    G.add(m);
    let body = null;
    if (drink) {
      const liquid =
          type === "water" || i === 26 ? "#bfe0ea" : sport || i === 29 ? col : "#2a150e",
        cap = sport ? "#fc7116" : type === "water" ? blue : col;
      body = new T.InstancedMesh(tin ? canShape(w, h) : bottle(w, liquid, cap, type), tin ? metal : plastic, list.length);
      body.userData.keep = 1;
      G.add(body);
    }
    const o = new T.Object3D();
    list.forEach((unit, j) => {
      const { x, y, z, ry } = unit;
      Object.assign(unit, { mesh: m, body, j });
      o.position.set(x, y + (drink && !tin ? 0.117 : h / 2), z);
      // nobody lines them up perfectly
      const n = Math.sin(x * 91.7 + z * 57.3 + y * 33.1) * 43758.5,
        k = n - Math.floor(n) - 0.5;
      o.rotation.set(0, ry + k * (drink ? 0.22 : 0.09), soft ? k * 0.05 : 0);
      o.updateMatrix();
      m.setMatrixAt(j, o.matrix);
      if (!body) return;
      o.position.y = y;
      o.updateMatrix();
      body.setMatrixAt(j, o.matrix);
    });
  }
  priceTags(G, tags, items, picture);
  return shopping(G, doors, shelves, stock);
}
// Each page load is a fresh game session. Transactions use integer cents only.
function shopping(G, doors, shelves, stock) {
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
  const icons = new Map();
  function icon(i) {
    if (!icons.has(i)) {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      art(c.getContext("2d"), i);
      icons.set(i, c.toDataURL());
    }
    return icons.get(i);
  }
  let wallet = 10000,
    cart = [],
    bag = [],
    active = null,
    review = false,
    message = "";
  const checkout = { title: "CHECKOUT" },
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
    if (unit.body) update(unit.body, unit.j);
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
        active.hinge
          ? Math.abs(x - active.x) > 0.48
          : Math.abs(x - active.x) > 0.4 ||
            Math.abs(z - active.z) > active.len / 2 + 0.48
      )
        continue;
      const center = new T.Vector3(x, y + 0.122, z);
      const score = ray
        ? ray.distanceSqToPoint(center)
        : Math.hypot(x - uNow, z - vNow) + Math.abs(1.42 - y) * 0.08;
      if (score < dist) {
        dist = score;
        best = unit;
      }
    }
    return { best, dist };
  }
  function add(i, unit = nearest(i).best) {
    if (!active?.ids.includes(i) || (active.hinge && !active.open)) return;
    if (total() + items[i][3] > wallet) {
      message = "Not enough game cash";
      render();
      return;
    }
    if (!unit) {
      message = "Out of stock here";
      render();
      return;
    }
    hideUnit(unit, true);
    held.push(unit);
    cart.push(i);
    message = items[i][0] + " added";
    render();
  }
  function toggle(d) {
    d.open = !d.open;
    review = false;
    message = "";
    render();
  }
  function pay() {
    if (active !== checkout || !cart.length || total() > wallet) return;
    const price = total();
    wallet -= price;
    held.length = 0;
    bag.push(...cart);
    for (const i of cart) addFood({ name: name(i), img: icon(i), note: "From On the Run" });
    cart = [];
    message = "Paid " + money(price) + " • " + bag.length + " in your bag";
    review = false;
    render();
  }
  function render() {
    panel.replaceChildren();
    if (!active) return;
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
        const img = document.createElement("img");
        img.src = icon(i);
        img.alt = "";
        b.append(img);
      }
      const t = document.createElement("strong");
      t.textContent = txt;
      b.append(t, document.createTextNode(right));
      b.onclick = fn;
      panel.append(b);
      return b;
    }
    line(active.title + "   ·   " + money(wallet) + " game cash", "head");
    if (message) line(message).setAttribute("role", "status");
    if (active === checkout || review) {
      if (cart.length) {
        for (const i of new Set(cart))
          btn(
            cart.filter((k) => k === i).length + " × " + name(i),
            () => {
              hideUnit(held.splice(cart.indexOf(i), 1)[0], false);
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
      if (active.hinge)
        btn(
          active.open ? "Close fridge" : "Open fridge",
          () => toggle(active),
          "primary",
        );
      if (active.ids && (!active.hinge || active.open))
        for (const i of active.ids)
          btn(name(i), () => add(i), "", i, "+ " + money(items[i][3]));
      if (active === hall && !cart.length)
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
    const inside = Math.abs(u) < 13.7 && Math.abs(v) < 8.7;
    const cooler =
      inside && v < -5.91 && u >= -9.5 && u < 7.5
        ? doors[Math.floor(u + 9.5)]
        : null;
    const rack = shelves.find(
      (a) => Math.abs(u - a.x) < 1.37 && Math.abs(v - a.z) < a.len / 2 + 0.77,
    );
    const next = !inside
      ? null
      : u > 6.82 && u < 9.15 && v > -2.4 && v < 4.85
        ? checkout
        : cooler || rack || hall;
    if (next !== active) {
      if (active?.hinge) active.open = false;
      active = next;
      message = "";
      review = false;
      panel.hidden = !active;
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
    if (!active || !active.ids || review) return false;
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
      minimum = 0.032;
    for (const i of active.ids) {
      const { best, dist } = nearest(i, r);
      if (best && dist < minimum) {
        selected = [i, best];
        minimum = dist;
      }
    }
    if (!selected) return false;
    add(...selected);
    return true;
  }
  return { update, tap };
}
