import * as T from "three";
const marks = {};
export function mark(parent, brand, x, y, z, width, ry = 0) {
  const papa = brand === "papa";
  const map = (marks[brand] ??= new T.TextureLoader().load(
    "real/" + (papa ? "papa.svg" : "rita.png"),
  ));
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, width * (papa ? 65.9 / 356.6 : 220 / 254)),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      alphaTest: 0.12,
      toneMapped: false,
    }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.userData.keep = 1;
  parent.add(mesh);
  return mesh;
}

export const carryMenus = {
  papa: [
    [-20, "Large pepperoni pizza", 16],
    [-21, "Large cheese pizza", 14],
  ],
  rita: [
    [-22, "Cherry Italian Ice", 4],
    [-23, "Mango Italian Ice", 4],
    [-24, "Blue Raspberry Italian Ice", 4],
    [-25, "Cherry Gelati", 6],
  ],
};
export const iceColors = [0xc91731, 0xffae26, 0x29aee6, 0xbb1238];

export function carryShops(K, room, shell) {
  const { mats, box, board } = K;
  for (const [key, color] of Object.entries({
    pine90: "#124e39",
    oak90: "#cf9c69",
    red90: "#cc1239",
    cream90: "#fff8eb",
    mint90: "#078547",
  }))
    mats[key] = K.std(color);
  for (const [id, x] of [
    ["papa", 1005],
    ["rita", 1055],
  ]) {
    const pizza = id === "papa",
      z = -761,
      w = 16,
      H = 4.7,
      trim = pizza ? "pine90" : "mint90";
    const r = room({
      id,
      theme: id,
      name: pizza ? "PAPA JOHNS" : "RITA’S ITALIAN ICE",
      x,
      z,
      ry: 0,
      W: w,
      H,
      wt: 3.4,
      wl: 1.15,
      wall: pizza ? "#faf7ed" : "#fff3bd",
      floor: pizza ? "floorW" : "tile",
      lightIndex: 2,
    });
    const b = (m, u, y, v, a, h, d, t) =>
      box(m, x + u, y, z + v, a, h, d, 0, t);
    shell(r, b, "stone", pizza ? "pine90" : "dkbrick", H);
    b("dark", 0, H, 0, w + 0.5, 0.23, 18.45);
    b("cream90", 0, H + 0.22, 0, w + 0.6, 0.16, 18.54);
    b("conc2", 0, 0.01, 10.35, 18, 0.09, 3.1);
    for (const s of [-1, 1]) {
      b("cream90", s * 7.64, 0, 9, 0.86, 5.83, 0.95);
      b(pizza ? "oak90" : trim, s * 7.14, 0, 9, 0.17, 5.33, 0.94);
      for (let i = 0; i < 4; i++)
        b(trim, s * (1.4 + i * 1.8), 0.53, 9, 0.088, 3.09, 0.15);
      for (const y of [0.51, 2.62, 3.38])
        b(trim, s * 4.33, y, 9, 5.85, 0.1, 0.16);
      b("dark", s * 5.4, 0.1, 10.45, 2, 0.58, 0.83);
      for (let i = -3; i <= 3; i++)
        b(
          "hedge",
          s * 5.4 + i * 0.26,
          0.68,
          10.45,
          0.31,
          0.4 + 0.16 * Math.cos(i * 2),
          0.68,
        );
      for (let i = 0; i < 8; i++)
        b("steel", s * (2.2 + i * 0.62), 4.55, -9.02, 0.22, 0.24, 0.09);
    }
    b("cream90", 0, 3.48, 9.05, 14.3, 2.36, 0.49);
    b("cream90", 0, 5.8, 9, 16.2, 0.19, 1.1);
    b("oak90", 0, 5.58, 9.3, 14.3, 0.21, 0.42);
    if (pizza) {
      for (const s of [-1, 1])
        for (let i = 0; i < 44; i++)
          b(trim, s * 8.01, 0.9, -8.4 + i * 0.39, 0.065, 3.76, 0.05);
      mark(K.G, id, x, 4.61, z + 9.32, 9);
      board(
        "PICK UP",
        1.82,
        0.34,
        x,
        3.05,
        z + 9.08,
        0,
        "#ffffff",
        "#104c39",
        "800 {}px Arial",
      );
    } else {
      for (let i = -22; i <= 22; i++) {
        const c = i % 2 ? "red90" : "cream90";
        b(c, i * 0.31, 3.28, 9.71, 0.31, 0.15, 1.52);
        b(c, i * 0.31, 3, 10.46, 0.31, 0.33, 0.06);
      }
      b(trim, 0, 3.65, 9.32, 14, 0.16, 0.09);
      mark(K.G, id, x, 4.82, z + 9.44, 3.35);
      for (const s of [-1, 1])
        board(
          s < 0 ? "ITALIAN ICE" : "FROZEN CUSTARD",
          4.4,
          0.59,
          x + s * 4.25,
          4.65,
          z + 9.36,
          0,
          "#06723f",
          null,
          "900 {}px Arial",
        );
    }
    b("cream90", 0, 1.22, -9.04, 9, 3.18, 0.24);
    mark(K.G, id, x, 2.87, z - 9.18, pizza ? 7.5 : 3.41, Math.PI);
    for (const u of [-4, 3]) {
      b("steel", u, 4.93, -3, 2, 0.69, 1.74);
      b("dark", u, 5.6, -3, 1.8, 0.05, 1.54);
    }
  }
}

export function carryInterior({
  r,
  G,
  box,
  cyl,
  sign,
  block,
  man,
  table,
  add,
  seat,
}) {
  const pizza = r.id === "papa",
    green = pizza ? "#094c38" : "#008348",
    cream = "#fffbea",
    red = "#ca1339",
    metal = "#b8bfc0",
    oak = "#cb9259",
    black = "#20252a";
  const label = (txt, x, y, z, w, h, bg = green, col = "#fff", ry = 0) =>
    sign(txt, x, y, z, w, h, { bg, col, ry, wt: 800 });
  const light = (x, y, z, w, h, d) =>
    add("lamp", new T.BoxGeometry(w, h, d).translate(x, y, z));
  for (const u of [-5.3, -2.65, 0, 2.65, 5.3])
    for (const v of [-6, -2, 2, 6]) light(u, 4, v, 1.18, 0.045, 0.36);
  box(green, 0, 3.31, -1.9, 15.3, 0.66, 0.83);
  box(cream, 0, 0, -1.5, 12.8, 1.04, 1);
  box(pizza ? metal : green, 0, 1.04, -1.5, 13, 0.075, 1.1);
  block(0, -1.5, 12.8, 1.05);
  for (let i = 0; i < 8; i++)
    box("#cdc9bd", 0, 0.12 * i, -0.99, 12.8, 0.009, 0.018);
  for (let i = -18; i <= 18; i++)
    box("#d4d2c8", i * 0.34, 0, -0.989, 0.008, 1, 0.015);
  for (const x of [-1.1, 1.1]) {
    box(black, x, 1.11, -1.52, 0.19, 0.24, 0.15);
    box(black, x, 1.32, -1.52, 0.56, 0.37, 0.09);
    label("PAY HERE", x, 1.49, -1.465, 0.49, 0.25);
    man(x, -2.54, 0);
  }
  label(
    pizza ? "Welcome to the Dough Show" : "Ice • Custard • Happiness",
    0,
    3.63,
    -1.466,
    8.6,
    0.49,
    green,
  );
  const menu = carryMenus[r.id];
  for (const side of [-1, 1]) {
    const x = side * 4.77;
    box(black, x, 2.15, -1.99, 3.52, 1.19, 0.1);
    sign(
      (c, w, h) => {
        c.fillStyle = pizza ? "#fff3d5" : "#bceefa";
        c.fillRect(0, 0, w, h);
        c.fillStyle = red;
        c.fillRect(0, 0, w, 84);
        c.fillStyle = "white";
        c.font = "900 54px Arial";
        c.fillText(
          side < 0 ? (pizza ? "FRESH PIZZA" : "ITALIAN ICE") : "COLD DRINKS",
          34,
          61,
        );
        const rows =
          side < 0
            ? menu
            : [
                ["", "Coca-Cola", 2.49],
                ["", "Aquafina", 1.99],
              ];
        rows.forEach(([, item, cost], i) => {
          c.fillStyle = "#12372b";
          c.font = "bold 41px Arial";
          c.fillText(item, 32, 139 + i * 58);
          c.fillText("$" + cost, 800, 139 + i * 58);
        });
      },
      x,
      2.75,
      -1.92,
      3.39,
      1.1,
    );
  }
  box(green, 7.56, 0, 2, 0.1, 4.03, 12.9);
  for (let i = 0; i < 48; i++)
    box("#07362a", 7.495, 0, -4 + i * 0.265, 0.02, 4, 0.016);
  for (const v of [1, 4.1, 7.1]) {
    box(oak, 7.2, 0, v, 0.5, 0.48, 2.84);
    block(7.2, v, 0.5, 2.84);
    for (const dz of [-0.7, 0, 0.7])
      seat(7.2, v + dz, 6, v + dz, 0.48, "bench");
    mark(G, r.id, 7.46, 2.46, v, pizza ? 2.59 : 1.52, -Math.PI / 2);
  }
  for (const x of [-5.4, 4.6])
    for (const z of [1.8, 5.46]) table(x, z, pizza ? oak : cream, !pizza);
  box(black, 0, 0.016, 7.24, 3, 0.018, 1.65);
  box(metal, 0, 0, -7.6, 13, 1, 0.94);
  box(cream, 0, 1, -7.6, 13, 0.1, 1.02);
  block(0, -7.6, 13, 1);
  for (let x = -6; x <= 6; x += 3) {
    man(x, -5.81, Math.PI);
    box(metal, x, 1.92, -8.24, 2.75, 0.05, 0.65);
  }
  if (pizza) {
    for (const x of [-4.4, 0, 4.4])
      for (let j = 0; j < 2; j++) {
        const y = 1.1 + j * 0.71;
        box(metal, x, y, -7.6, 3, 0.69, 1.36);
        box(black, x, y + 0.11, -6.9, 2.62, 0.34, 0.09);
        box("#da6820", x, y + 0.145, -6.84, 2.25, 0.07, 0.025);
      }
    box(black, -6.83, 0, -1, 1.42, 2.86, 1);
    label("PICK UP", -6.83, 2.56, -0.48, 1.34, 0.47);
    for (let j = 0; j < 5; j++) {
      box(green, -6.83, 0.18 + j * 0.44, -0.87, 1.42, 0.05, 1);
      for (let n = 0; n < 1 + (j % 3); n++)
        box(cream, -6.83, 0.23 + j * 0.44 + n * 0.085, -0.7, 0.77, 0.08, 0.61);
    }
    for (let i = 0; i < 8; i++) {
      const x = 2.4 + i * 0.42;
      cyl("#ae6626", x, 1.12, -1.5, 0.18, 0.18, 0.035, 32);
      cyl("#efbc57", x, 1.155, -1.5, 0.165, 0.165, 0.005, 32);
      for (let j = 0; j < 7; j++)
        cyl(
          red,
          x + 0.105 * Math.cos(j * 0.9),
          1.16,
          -1.5 + 0.105 * Math.sin(j * 0.9),
          0.027,
          0.027,
          0.005,
          10,
        );
    }
    mark(G, r.id, -7.54, 2.32, 3.7, 5.6, Math.PI / 2);
  } else {
    for (let i = 0; i < 6; i++) {
      const x = i * 2 - 5;
      box(metal, x, 1.1, -7.6, 1.7, 1.56, 1);
      box(black, x, 1.34, -7.08, 1.32, 0.95, 0.12);
      for (const d of [-0.4, 0, 0.4]) {
        cyl(metal, x + d, 1.52, -6.94, 0.052, 0.058, 0.49);
        cyl(red, x + d, 1.92, -6.94, 0.064, 0.063, 0.26);
      }
    }
    for (const side of [-1, 1]) {
      box("#abd4d2", side * 4, 1.12, -1, 4, 0.69, 0.025, 0, "gl");
      box(metal, side * 4, 1.81, -1, 4, 0.038, 0.03);
      for (let i = 0; i < 8; i++) {
        const x = side * (2.36 + i * 0.47),
          c = iceColors[i % 4];
        cyl(metal, x, 1.12, -1.38, 0.219, 0.17, 0.18, 24);
        cyl(c, x, 1.3, -1.38, 0.185, 0.2, 0.043, 24);
        cyl(c, x, 1.12, -1.81, 0.115, 0.11, 0.49, 16);
        cyl(red, x, 1.61, -1.81, 0.124, 0.124, 0.064);
        for (let j = 0; j < 8; j++)
          cyl(cream, x, 0.022 * j + 1.12, -1.12, 0.06, 0.05, 0.025, 18);
      }
    }
    mark(G, r.id, -7.55, 2.35, 3.3, 2.66, Math.PI / 2);
    for (let i = 0; i < 34; i++)
      box(i % 2 ? red : cream, 0, 0.01 + i * 0.029, -0.976, 12.8, 0.029, 0.016);
  }
}
