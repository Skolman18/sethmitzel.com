import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
// Retail face corners (clockwise from top left), units, container and individual drink crop.
// The final three sheets use the display coordinates of the supplied cooler photographs.
export const beers = [
  [
    "Bud Light",
    2399,
    [185, 113, 439, 123, 439, 314, 185, 331],
    24,
    "b",
    [84, 34, 444, 49],
  ],
  [
    "Miller Lite",
    2399,
    [186, 79, 480, 51, 480, 272, 186, 352],
    24,
    "c",
    [91, 172, 465, 75],
  ],
  [
    "Michelob Ultra",
    2699,
    [175, 108, 474, 123, 474, 342, 175, 366],
    24,
    "s",
    [80, 65, 419, 56],
  ],
  [
    "Coors Light",
    1599,
    [144, 109, 464, 78, 464, 304, 144, 380],
    12,
    "b",
    [76, 60, 461, 48],
  ],
  [
    "Busch Light",
    2499,
    [203, 99, 469, 110, 469, 312, 203, 340],
    30,
    "c",
    [104, 92, 397, 69],
  ],
  [
    "Modelo Especial",
    1899,
    [188, 137, 479, 137, 479, 416, 188, 416],
    12,
    "b",
    [105, 43, 454, 75],
  ],
  [
    "Budweiser",
    2399,
    [253, 133, 467, 141, 467, 293, 253, 287],
    24,
    "c",
    [87, 143, 349, 53],
  ],
  [
    "Keystone Light",
    2099,
    [210, 147, 470, 95, 470, 275, 210, 344],
    30,
    "c",
    [103, 162, 473, 81],
  ],
  [
    "Natural Light",
    2099,
    [237, 102, 460, 112, 460, 343, 237, 330],
    30,
    "c",
    [108, 89, 366, 64],
  ],
  [
    "Corona Extra",
    1799,
    [215, 128, 429, 128, 429, 453, 215, 453],
    12,
    "b",
    [171, 57, 468, 42],
  ],
  [
    "Heineken",
    1799,
    [236, 227, 412, 227, 412, 446, 236, 446],
    12,
    "b",
    [130, 111, 476, 47],
  ],
  ["Blue Moon Belgian White", 299, null, 1, "c", [250, 11, 489, 120]],
  ["Voodoo Ranger IPA", 369, null, 1, "t", [290, 6, 494, 97]],
  [
    "Cayman Jack Margarita",
    1799,
    [207, 85, 472, 69, 472, 274, 207, 256],
    12,
    "s",
    [110, 35, 472, 73],
  ],
  [
    "Smirnoff Ice Party Pack",
    1799,
    [10, 73, 490, 73, 490, 455, 10, 455],
    12,
    "b",
    [250, 95, 405, 51],
  ],
  ["Vizzy Hard Seltzer", 1699, [19, 160, 481, 160, 481, 456, 19, 456], 12, "s"],
  [
    "White Claw Variety",
    2899,
    [224, 163, 462, 166, 462, 276, 224, 278],
    24,
    "s",
    [129, 46, 457, 70],
  ],
  ["Bud Light Lime", 299, null, 1, "t", [140, 45, 457, 70]],
  ["Stella Artois", 299, null, 1, "b", [249, 9, 492, 63]],
  [
    "Samuel Adams Boston Lager",
    1799,
    [117, 80, 341, 66, 341, 321, 117, 363],
    12,
    "c",
    [412, 142, 354, 53],
  ],
  [
    "Guinness Draught",
    1299,
    [236, 254, 428, 244, 428, 400, 236, 420],
    6,
    "b",
    [114, 93, 416, 40],
  ],
  [
    "Pacifico Clara",
    2499,
    [251, 145, 468, 145, 468, 286, 251, 286],
    18,
    "c",
    [175, 137, 356, 61],
  ],
  ["Athletic Run Wild IPA", 269, null, 1, "c", [249, 76, 425, 60]],
  [
    "Truly Party Pack",
    1799,
    [79, 147, 371, 145, 371, 319, 79, 319],
    12,
    "s",
    [428, 98, 315, 38],
  ],
];
const photo = (title, l, t, r, b, kind = "carrier", sheet = 0, count = 6) =>
  beers.push([
    title,
    kind === "can" ? 299 : count === 6 ? 999 : 1599,
    [l, t, r, t, r, b, l, b],
    count,
    kind === "can" ? "t" : kind === "carrier" ? "b" : "c",
    null,
    sheet,
    kind,
  ]);
for (const [title, x, y, X, Y] of [
  ["Dale’s Pale Ale", 55, 179, 82, 220],
  ["Tallgrass Buffalo Sweat", 92, 116, 117, 171],
  ["Tallgrass 8-Bit", 219, 115, 246, 171],
  ["Pseudo Sue", 323, 168, 355, 220],
  ["Dorothy’s New World Lager", 424, 168, 452, 221],
  ["Brigade Ale", 614, 162, 669, 220],
  ["Burnout Brown", 681, 162, 714, 220],
])
  photo(title, x, y, X, Y, "can", 0, 1);
for (const spec of [
  ["Samuel Adams Boston Lager Bottles", 122, 309, 204, 371],
  ["Rebel Juiced IPA", 209, 314, 266, 373],
  ["Rebel Grapefruit IPA", 273, 317, 329, 375],
  ["Samuel Adams Rebel IPA", 335, 318, 393, 378],
  ["Exile Ruthie", 408, 331, 500, 386],
  ["Exile Hannah", 510, 331, 604, 387],
  ["Peach Tree Blonde Fatale", 634, 355, 741, 393],
  ["Blue Moon Harvest", 53, 454, 121, 503],
  ["Blue Moon Mango", 130, 459, 182, 507],
  ["Blue Moon Belgian White", 194, 465, 268, 513],
  ["Leinenkugel’s Grapefruit Shandy", 370, 477, 451, 521],
  ["Leinenkugel’s Summer Shandy", 461, 480, 547, 526],
  ["Shock Top Belgian White", 215, 588, 283, 635],
  ["Goose Island 312", 303, 615, 380, 645],
  ["Goose Island Fest Bier", 389, 623, 439, 654],
  ["Goose Island IPA", 449, 630, 530, 663],
  ["Bell’s Two Hearted Ale", 549, 637, 633, 672],
  ["Lagunitas Little Sumpin’", 650, 649, 706, 681],
  ["Elysian Space Dust IPA", 276, 758, 320, 783],
  ["New Belgium Voodoo Ranger IPA", 427, 764, 478, 799],
  ["New Belgium Fat Tire", 492, 776, 545, 811],
  ["New Belgium Citradelic", 561, 782, 613, 816],
  ["Shiner Bock", 626, 791, 680, 825],
  ["Sierra Nevada Torpedo", 292, 885, 339, 916],
  ["Founders All Day IPA", 356, 895, 401, 919],
])
  photo(...spec);
photo("Boulevard Unfiltered Wheat", 413, 902, 462, 925, "box", 0, 12);
photo("Budweiser Select", 1685, 1167, 1817, 1234, "box", 1, 12);
photo("Bud Light Next", 1409, 1493, 1500, 1602, "box", 1, 12);
photo("Busch Light For the Farmers", 811, 1484, 1183, 1647, "box", 1, 30);
photo("Natural Light", 304, 219, 355, 237, "box", 2, 15);
photo("Keystone Light", 390, 124, 480, 158, "box", 2, 15);
// The single and the case share a product photograph, but scan as separate purchases.
const singles = [4,1,2,6,7,8,18,21];
for(const i of singles){
 const [brand,,, ,kind,crop]=beers[i];
 beers.push([brand,i===4||i===8||i===7?199:249,null,1,kind,crop,undefined,"single",i]);
}
beers.push(
  ["Twisted Tea Original Hard Iced Tea",399,null,1,"24oz",[250,24,373,68]],
  ["Twisted Tea Half & Half Hard Iced Tea",399,null,1,"24oz",[250,25,373,65]],
);
export const beerAt = (id) => beers[id - 75];
export function drinkSize(id) {
  const [, , , count, k] = beerAt(id),
    b = k === "b";
  return {
    w: k === "24oz" ? .076 : k === "s" ? 0.058 : 0.066,
    d: k === "24oz" ? .076 : k === "s" ? 0.058 : 0.066,
    h: k === "24oz" ? .205 : b ? 0.228 : k === "c" ? 0.123 : 0.159,
    drink: true,
    can: !b,
    count,
  };
}
export function packSize(id) {
  const a = beerAt(id),
    n = a[3];
  if (n === 1) return drinkSize(id);
  if (a[7] === "carrier" || n === 6) return { w: 0.213, h: 0.232, d: 0.145 };
  return {
    w: n > 20 ? 0.408 : 0.288,
    h: n > 20 ? 0.255 : 0.237,
    d: n > 20 ? 0.271 : 0.202,
  };
}
const texKey = (id) =>
  beerAt(id)[6] === undefined ? "beer" + (beerAt(id)[8] ?? id - 75) : "shelf" + beerAt(id)[6];
const size = (id) =>
  [
    [756, 1008],
    [2560, 1707],
    [500, 300],
  ][beerAt(id)[6]] || [500, 500];
function corners(id) {
  const [, , face, , , single] = beerAt(id);
  if (face) return face;
  const [x, t, b, r] = single;
  return [x - r, t, x + r, t, x + r, b, x - r, b];
}
export function beerIcon(id, sources) {
  const [w, h] = size(id),
    [x, t, r, , , b] = corners(id),
    s = Math.min(38 / (r - x), 38 / (b - t)),
    el = document.createElement("span");
  el.style.cssText =
    "display:block;flex:none;width:" +
    (r - x) * s +
    "px;height:" +
    (b - t) * s +
    "px;background:url(" +
    sources.get(texKey(id)) +
    ") -" +
    x * s +
    "px -" +
    t * s +
    "px / " +
    w * s +
    "px " +
    h * s +
    "px no-repeat";
  return el;
}
function faceUV(id, x, y) {
  const [w, h] = size(id),
    q = corners(id),
    p = (k) =>
      (q[k] * (1 - x) + q[k + 2] * x) * y +
      (q[k + 6] * (1 - x) + q[k + 4] * x) * (1 - y);
  return [p(0) / w, 1 - p(1) / h];
}
function printed(map) {
  return new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.31,
    roughness: 0.55,
  });
}
export function beerModel(id, maps, individual = false, open = false) {
  const a = beerAt(id),
    map = maps.get(texKey(id)),
    mat = printed(map);
  if (individual || a[3] === 1) {
    const { w, h, can } = drinkSize(id);
    const profile = can
      ? [
          [0, 0.8],
          [0.025, 0.91],
          [0.055, 1],
          [0.895, 1],
          [0.95, 0.84],
          [0.98, 0.84],
          [0.99, 0.88],
          [1, 0.86],
        ]
      : [
          [0, 0.88],
          [0.025, 0.99],
          [0.574, 1],
          [0.62, 0.96],
          [0.66, 0.86],
          [0.76, 0.53],
          [0.825, 0.41],
          [0.93, 0.387],
          [0.958, 0.44],
          [0.97, 0.44],
          [0.98, 0.47],
          [1, 0.47],
        ];
    const g = new T.LatheGeometry(
      profile.map(([y, r]) => new T.Vector2((w * r) / 2, h * y)),
      individual ? 80 : 20,
    );
    const pos = g.attributes.position,
      uv = g.attributes.uv;
    for (let n = 0; n < pos.count; n++) {
      const t = pos.getY(n) / h,
        x = pos.getX(n) / w;
      if (a[5]) {
        const [cx, top, end, r] = a[5];
        uv.setXY(
          n,
          (cx + r * 1.9 * x) / 500,
          1 - (end + (top - end) * t) / 500,
        );
      } else uv.setXY(n, ...faceUV(id, 0.5 + x * 0.93, t));
    }
    const lid = new T.CylinderGeometry(
      w * (can ? 0.428 : 0.235),
      w * (can ? 0.428 : 0.235),
      0.0018,
      24,
    ).translate(0, h - 0.0007, 0);
    const foot = new T.CircleGeometry(w * 0.45, 24)
      .rotateX(Math.PI / 2)
      .translate(0, 0.0002, 0);
    return [
      mergeGeometries([g, lid, foot], true),
      [
        mat,
        new T.MeshStandardMaterial({
          color: open && !can ? 0x312017 : 0xc5c6c3,
          metalness: 0.28,
        }),
        new T.MeshStandardMaterial({ color: 0x625950 }),
      ],
    ];
  }
  const { w, h, d } = packSize(id),
    carrier = a[7] === "carrier" || a[3] === 6,
    y = carrier ? 0.144 : h;
  const body = new RoundedBoxGeometry(w, y, d, 1, 0.003).translate(0, y / 2, 0);
  const uv = body.attributes.uv;
  for (let n = 0; n < uv.count; n++)
    uv.setXY(n, ...faceUV(id, uv.getX(n), uv.getY(n)));
  if (!carrier) return [body, mat];
  const bottles = [],
    caps = [];
  for (const x of [-0.068, 0, 0.068])
    for (const z of [-0.035, 0.035]) {
      bottles.push(
        new T.LatheGeometry(
          [
            [0.031, 0.14],
            [0.03, 0.15],
            [0.017, 0.178],
            [0.012, 0.208],
            [0.012, 0.228],
          ].map((p) => new T.Vector2(...p)),
          12,
        )
          .translate(x, 0, z)
          .toNonIndexed(),
      );
      caps.push(
        new T.CylinderGeometry(0.014, 0.014, 0.006, 16)
          .translate(x, 0.229, z)
          .toNonIndexed(),
      );
    }
  const panel = new T.Shape();
  panel.moveTo(-0.1, 0);
  panel.lineTo(-0.1, 0.04);
  panel.lineTo(-0.066, 0.085);
  panel.lineTo(0.066, 0.085);
  panel.lineTo(0.1, 0.04);
  panel.lineTo(0.1, 0);
  panel.closePath();
  const slot = new T.Path();
  slot.absellipse(0, 0.064, 0.051, 0.012, 0, 2 * Math.PI, true);
  panel.holes.push(slot);
  const handle = new T.ExtrudeGeometry(panel, {
    depth: 0.004,
    bevelEnabled: false,
  }).translate(0, 0.136, 0);
  return [
    mergeGeometries(
      [body, mergeGeometries(bottles), mergeGeometries(caps), handle],
      true,
    ),
    [
      mat,
      new T.MeshStandardMaterial({ color: 0x422112, roughness: 0.18 }),
      new T.MeshStandardMaterial({ color: 0xcb9943, metalness: 0.32 }),
      new T.MeshStandardMaterial({ color: 0x392f27 }),
    ],
  ];
}
