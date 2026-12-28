// Merchandise and place settings. Batch repeated shapes per walk-in room so
// the game can hide the entire collection with its existing proximity switch.
window.stockRooms = (() => {
  const packs = [
    ["#b41d1a", "KETTLE", "Sea salt"],
    ["#125496", "RIDGES", "Sour cream"],
    ["#e19306", "CRUNCH", "Cheddar"],
    ["#237249", "POTATO", "Dill pickle"],
    ["#6c291f", "TRAIL", "Roasted nuts"],
    ["#562b88", "TWISTS", "Pretzels"],
    ["#00858e", "POPCORN", "Butter"],
    ["#e4491d", "FIRE", "Spicy BBQ"],
    ["#143662", "NORTH", "Spring water"],
    ["#007a55", "CITRUS", "Lemon lime"],
    ["#b91332", "COLA", "Classic"],
    ["#ed7b0e", "ORANGE", "Sparkling"],
    ["#8b2e16", "OATS", "Honey granola"],
    ["#184078", "CRACKERS", "Sea salt"],
    ["#085649", "MINTS", "Peppermint"],
    ["#642846", "COCOA", "Dark chocolate"],
  ];
  let atlas;
  function packaging(T) {
    if (atlas) return atlas;
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = 1024;
    const c = sheet.getContext("2d");
    packs.forEach(([color, name, taste], i) => {
      c.save();
      c.translate((i % 4) * 256, Math.floor(i / 4) * 256);
      c.fillStyle = color;
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = "#fff1cc";
      c.beginPath();
      c.ellipse(128, 91, 116, 45, -0.1, 0, Math.PI * 2);
      c.fill();
      c.textAlign = "center";
      c.font = "italic 900 44px Arial";
      c.fillStyle = color;
      c.fillText(name, 128, 106, 200);
      c.fillStyle = "white";
      c.font = "bold 21px Arial";
      c.fillText(taste, 128, 156);
      c.font = "bold 15px Arial";
      c.fillText(
        i < 8 ? "SMALL BATCH" : i < 12 ? "ICE COLD" : "SIBLEY BAY",
        128,
        34,
      );
      if (i < 8)
        for (let j = 0; j < 3; j++) {
          c.fillStyle = ["#db8322", "#fcb535", "#ffe393"][j];
          c.beginPath();
          c.ellipse(85 + j * 41, 197, 40, 21, 0.65 - j * 0.62, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = "#b86a24";
          c.stroke();
        }
      else {
        c.font = "bold 31px Georgia";
        c.fillText(i < 12 ? "500 mL" : "NET WT  6 OZ", 128, 206);
      }
      for (let j = 0; j < 256; j += 5) {
        c.fillStyle = "#ffffff60";
        c.fillRect(j, 4, 2, 9);
        c.fillRect(j, 242, 2, 9);
      }
      const g = c.createLinearGradient(0, 0, 256, 0);
      ["#0006", "#fff4", "#fff0", "#0001", "#0006"].forEach((v, j) =>
        g.addColorStop(j / 4, v),
      );
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
      c.restore();
    });
    atlas = new T.CanvasTexture(sheet);
    atlas.colorSpace = T.SRGBColorSpace;
    atlas.anisotropy = 4;
    return atlas;
  }
  return (T, root, room, sign) => {
    const deli = room.theme === "subs",
      fish = room.theme === "fish",
      pub = room.id === "old10",
      shop = room.theme === "market";
    if (!(deli || fish || pub || shop)) return;
    const batches = {},
      white = "#f8f3e9",
      steel = "#b6c0c5",
      black = "#20242a",
      red = "#bb242c",
      navy = "#113e74";
    const add = (kind, color, x, y, z, w, h, d, ry = 0, tile = -1, rx = 0) => {
      (batches[kind] ??= []).push([
        color,
        x,
        y + h / 2,
        z,
        w,
        h,
        d,
        ry,
        tile,
        rx,
      ]);
    };
    const box = (...args) => add("box", ...args),
      oval = (...args) => add("oval", ...args);
    const round = (color, x, y, z, r, h) =>
      add("round", color, x, y, z, 2 * r, h, 2 * r);
    const label = (txt, x, y, z, w, h, bg, col = white, ry = 0) =>
      sign(txt, x, y, z, w, h, { bg, col, ry, g: 0.54 });
    function bottle(x, y, z, h, color, flavor = 0) {
      const r = h * 0.145;
      round(color, x, y, z, r, h * 0.72);
      round(color, x, y + 0.72 * h, z, r * 0.49, h * 0.25);
      oval(color, x, y + 0.62 * h, z, r * 2, h * 0.2, r * 2);
      round(
        flavor % 2 ? white : "#ffcd66",
        x,
        y + h * 0.28,
        z,
        r * 1.018,
        0.27 * h,
      );
      round(flavor % 2 ? red : navy, x, y + h * 0.36, z, r * 1.03, 0.065 * h);
      round(flavor % 2 ? steel : color, x, y + h * 0.94, z, r * 0.59, h * 0.07);
    }
    // Render the menu and sports screens at their actual display aspect.
    function panel(x, y, z, w, h, draw, ry = 0) {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = Math.round((1024 * h) / w);
      draw(c.getContext("2d"), c.width, c.height);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      const mesh = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ map, toneMapped: false }),
      );
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      root.add(mesh);
    }
    function gameScreen(c, w, h) {
      c.fillStyle = "#274634";
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 11; j++) {
        const x = (j * w) / 10;
        c.fillStyle = "#ffffff33";
        c.fillRect(x, 0, w / 20, h);
        c.fillStyle = "white";
        c.fillRect(x, 0, 3, h);
        for (let k = 0; k < 5; k++)
          for (const y of [h * 0.28, h * 0.64])
            c.fillRect(x + (k * w) / 50, y, 3, 11);
        c.font = "bold 32px Arial";
        c.fillText(Math.min(10 - j, j) * 10, x - 18, h * 0.77);
      }
      for (let team = 0; team < 2; team++)
        for (let j = 0; j < 11; j++) {
          const x =
              478 + (team ? 1 : -1) * (24 + 12 * (j % 3) + (j > 6 ? 98 : 0)),
            y = 65 + ((j * 121) % (h - 140));
          c.beginPath();
          c.arc(x, y, 15, 0, Math.PI * 2);
          c.fillStyle = team ? "#ffbb22" : "#4d398d";
          c.fill();
          c.fillStyle = "#fafafa";
          c.fillRect(x - 6, y - 8, 12, 9);
        }
      c.fillStyle = "#122239";
      c.fillRect(90, h - 69, 850, 56);
      c.fillStyle = "white";
      c.font = "bold 32px Arial";
      c.fillText(
        "BISMARCK   21      MANDAN   17       4TH     02:18",
        117,
        h - 29,
      );
    }
    function place(x, z, id) {
      const y = 0.767;
      // Napkin dispenser, folded paper, sauce bottle and salt shaker.
      box(steel, x, y, z - 0.29, 0.138, 0.135, 0.093);
      box(black, x, y + 0.052, z - 0.24, 0.105, 0.055, 0.006);
      box(white, x, y + 0.083, z - 0.237, 0.083, 0.041, 0.009);
      bottle(x + 0.133, y, z - 0.29, 0.192, red, id);
      round(white, x - 0.112, y, z - 0.29, 0.024, 0.085);
      round(steel, x - 0.112, y + 0.085, z - 0.29, 0.025, 0.018);
      if (id % 5 === 1) return;
      for (const dir of id % 3 === 1 ? [1] : [-1, 1]) {
        const px = x + dir * 0.242,
          pz = z + 0.04;
        box(white, px + dir * 0.161, y, pz, 0.055, 0.004, 0.205);
        box(steel, px + dir * 0.16, y + 0.006, pz, 0.014, 0.006, 0.181);
        if (deli) {
          box("#ede1bf", px, y, pz, 0.266, 0.012, 0.21);
          for (const [c, dy, h] of [
            ["#c68132", 0, 0.034],
            ["#923936", 0.03, 0.02],
            ["#c93728", 0.048, 0.014],
            ["#77a136", 0.06, 0.016],
            ["#e5ac59", 0.075, 0.05],
          ])
            oval(c, px, y + 0.012 + dy, pz, 0.25, h, 0.099);
          add("cup", white, px, y, z + 0.308, 0.095, 0.16, 0.095);
          round(navy, px, y + 0.04, z + 0.308, 0.046, 0.046);
          round(red, px, y + 0.16, z + 0.308, 0.052, 0.013);
          round(white, px, y + 0.17, z + 0.308, 0.005, 0.083);
        } else {
          round(white, px, y, pz, 0.143, 0.02);
          round("#ded7c9", px, y + 0.02, pz, 0.122, 0.004);
          if (pub) {
            for (const [c, dy, h] of [
              ["#c98638", 0, 0.033],
              ["#60321c", 0.03, 0.035],
              ["#6c9a3d", 0.062, 0.016],
              ["#ffc24a", 0.076, 0.013],
              ["#d99b4b", 0.086, 0.053],
            ])
              oval(c, px - 0.023, y + 0.023 + dy, pz, 0.15, h, 0.15);
          } else {
            for (const j of [-1, 1])
              oval(
                "#c77a2e",
                px - 0.04,
                y + 0.025,
                pz + j * 0.031,
                0.149,
                0.048,
                0.054,
                j * 0.19,
              );
            round("#fff9d9", px - 0.044, y + 0.028, pz + 0.081, 0.028, 0.027);
            oval(
              "#ffdf35",
              px + 0.011,
              y + 0.031,
              pz - 0.082,
              0.055,
              0.039,
              0.033,
            );
          }
          for (let j = 0; j < 6; j++)
            box(
              "#f3bc50",
              px + 0.073 + ((j % 3) - 1) * 0.013,
              y + 0.026 + j * 0.006,
              pz,
              0.012,
              0.012,
              0.123,
              j * 0.47,
            );
          const gz = z + 0.3;
          add("cup", "#b66b13", px, y, gz, 0.088, 0.142, 0.088);
          round("#ffefce", px, y + 0.142, gz, 0.045, 0.019);
          round("#d4dbde", px, y, gz, 0.037, 0.012);
        }
      }
    }
    (room.settings || []).forEach(([x, z], i) => place(x, z, i));
    if (deli) {
      box(black, -9.72, 2.126, -7.03, 5.72, 1.42, 0.08);
      panel(-9.72, 2.83, -6.92, 5.6, 1.3, (c, w, h) => {
        c.fillStyle = "#fff8e9";
        c.fillRect(0, 0, w, h);
        const sections = [
          [
            "COLD SUBS",
            "#7  Turkey & Provolone",
            "#8  Club Sub",
            "#13  The Original Italian",
            "#14  The Veggie",
          ],
          [
            "CHEESE STEAKS",
            "#17  Famous Philly",
            "#26  Bacon Ranch Chicken",
            "#43  Chipotle Cheese Steak",
            "#56  Big Kahuna",
          ],
          [
            "BOAT PICKUP",
            "Subs by the box",
            "Chips & cold drinks",
            "Cookies and brownies",
            "Pick up by the docks",
          ],
        ];
        sections.forEach(([name, ...items], j) => {
          const x = j * 341;
          c.fillStyle = j === 2 ? "#b52a31" : "#142d4b";
          c.fillRect(x, 0, 336, 50);
          c.fillStyle = "white";
          c.font = "bold 28px Arial";
          c.fillText(name, x + 14, 35);
          items.forEach((item, k) => {
            c.fillStyle = "#25282a";
            c.font = "bold 22px Arial";
            c.fillText(item, x + 14, 88 + k * 43, 310);
            c.fillStyle = "#cfc5b4";
            c.fillRect(x + 12, 98 + k * 43, 309, 2);
          });
        });
      });
      for (let row = 0; row < 4; row++)
        for (let k = 0; k < 13; k++) {
          const x = -9.78 + k * 0.28,
            y = 0.17 + row * 0.24;
          add(
            "bag",
            white,
            x,
            y,
            -3.89,
            0.213,
            0.202,
            0.103,
            0,
            (row + Math.floor(k / 4)) % 8,
          );
        }
      for (let row = 0; row < 4; row++) {
        box(steel, -8.1, 0.153 + row * 0.24, -3.69, 3.66, 0.027, 0.02);
        for (let i = 0; i < 4; i++)
          box(
            "#ffedb4",
            -9.5 + i * 0.92,
            0.149 + row * 0.24,
            -3.675,
            0.166,
            0.038,
            0.012,
          );
      }
      // POS terminal, card reader, receipt printer, bread and deli case.
      box(black, -3.33, 1.14, -4.54, 0.29, 0.045, 0.24);
      box(black, -3.33, 1.18, -4.54, 0.062, 0.18, 0.07);
      box(black, -3.33, 1.34, -4.54, 0.46, 0.305, 0.045);
      label("Jersey Mike’s", -3.33, 1.5, -4.514, 0.41, 0.24, navy);
      box(black, -3, 1.14, -4.28, 0.136, 0.105, 0.195);
      box("#8fd4cd", -3, 1.246, -4.28, 0.12, 0.008, 0.084);
      box(black, -3.89, 1.14, -4.44, 0.18, 0.163, 0.21);
      box(white, -3.89, 1.3, -4.44, 0.1, 0.065, 0.008);
      for (let i = 0; i < 6; i++)
        bottle(
          -12.22 + i * 0.14,
          1.14,
          -4.53,
          0.272,
          i % 2 ? "#8f4216" : "#86902e",
          i,
        );
      for (let k = 0; k < 3; k++) {
        const x = -11.1 + k * 0.61;
        box(steel, x, 1.14, -4.56, 0.56, 0.035, 0.54);
        for (let j = 0; j < 4; j++)
          oval(
            ["#b55244", "#ffc983", "#dc9b57"][k],
            x,
            1.18 + j * 0.033,
            -4.5,
            0.43,
            0.11,
            0.15,
          );
      }
      for (let z = -3; z < 6; z += 2.14) {
        box(steel, -17.13, 1.09, z, 0.155, 0.15, 0.11);
        box(white, -17.13, 1.22, z, 0.1, 0.05, 0.02);
      }
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 5; i++)
          if ((i * 3 + row) % 4) {
            const x = 3.2 + i * 0.55;
            box("#d2aa70", x, 0.572 + row * 0.6, 7.6, 0.32, 0.038, 0.18);
            box(white, x, 0.44 + row * 0.6, 7.485, 0.083, 0.117, 0.008);
          }
    }
    if (shop) {
      for (const [x, z, len, side, row, y, depth] of room.racks) {
        const n = Math.floor(len / 0.178),
          face = x + side * (depth - 0.073);
        for (let k = 0; k < n; k++) {
          const p = z - len / 2 + ((k + 0.5) * len) / n,
            idx = (Math.floor(k / 4) + row + Math.round(x + 8)) % 4;
          if (row === 0) {
            const color = ["#8ebbd8", "#28864a", "#472620", "#ef8d23"][idx];
            round(color, face, y, p, 0.058, 0.218);
            round(color, face, y + 0.218, p, 0.027, 0.055);
            round(packs[8 + idx][0], face, y + 0.27, p, 0.03, 0.021);
            add(
              "drink",
              white,
              face,
              y + 0.045,
              p,
              0.119,
              0.135,
              0.119,
              (side * Math.PI) / 2,
              8 + idx,
            );
          } else if (row === 1) {
            add(
              "pack",
              white,
              face,
              y,
              p,
              0.158,
              0.248,
              0.114,
              (side * Math.PI) / 2,
              12 + idx,
            );
          } else {
            add(
              "bag",
              white,
              face,
              y,
              p,
              0.17,
              0.223 + (k % 3) * 0.012,
              0.127,
              (side * Math.PI) / 2,
              idx + (row === 2 ? 4 : 0),
            );
          }
          if (k % 4 === 1)
            box("#ffda61", x + side * depth, y - 0.02, p, 0.012, 0.035, 0.111);
        }
      }
      for (const [x, txt] of [
        [-4.6, "SNACKS"],
        [-1.6, "CANDY"],
        [1.4, "CHIPS"],
        [4.4, "TRAIL MIX"],
      ]) {
        label(txt, x, 1.52, -0.18, 0.65, 0.165, "#ffcf19", navy);
        for (let row = 0; row < 4; row++)
          for (let j = -1; j <= 1; j++)
            add(
              "bag",
              white,
              x + j * 0.19,
              0.22 + row * 0.29,
              -0.14,
              0.18,
              0.256,
              0.1,
              0,
              (j + row + Math.round(x + 7)) % 8,
            );
      }
      for (let x = -9; x <= 7; x++) {
        box("#d5f3ff", x, 2.391, -7.66, 0.92, 0.034, 0.042);
        for (let row = 0; row < 5; row++)
          box("#dde5e8", x, 0.187 + row * 0.437, -7.665, 0.88, 0.022, 0.03);
      }
      // Coffee grinders, stacked takeaway cups and syrup bottles.
      for (const z of [4, 4.9, 5.8]) {
        round("#40281c", -13, 1.76, z, 0.176, 0.207);
        round(black, -13, 1.967, z, 0.19, 0.031);
        for (let j = 0; j < 6; j++)
          add(
            "cup",
            white,
            -12.7,
            0.973 + j * 0.022,
            z + 0.27,
            0.09,
            0.13,
            0.09,
          );
      }
      for (let j = 0; j < 5; j++)
        bottle(-12.72, 0.973, 2.66 + j * 0.16, 0.277, "#7b3313", j);
      for (const z of [-1, 3.4])
        label(
          z < 0 ? "HOT COFFEE" : "COLD DRINKS",
          13.056,
          2.59,
          z,
          1.6,
          0.52,
          navy,
          white,
          -Math.PI / 2,
        );
    }
    if (fish)
      for (const x of [-19.5, -5.5])
        panel(x, 3.94, -7.68, 3.36, 1.77, gameScreen);
    if (fish || pub) {
      const start = -room.W / 2 + 1.4;
      for (let k = 0; k < 8; k++) {
        const x = start + k * 0.167;
        round(steel, x, 1.13, -4.6, 0.024, 0.39);
        round(
          ["#caae6d", red, navy, "#f4ede0"][k % 4],
          x,
          1.52,
          -4.6,
          0.033,
          0.119,
        );
        box(steel, x, 1.435, -4.538, 0.028, 0.032, 0.104);
      }
      for (let k = 0; k < 4; k++) {
        const x = -3.6 - k * 0.184;
        round("#bd7529", x, 1.13, -4.48, 0.054, 0.141);
        round("#eee6d4", x, 1.271, -4.48, 0.055, 0.025);
      }
      for (let i = 0; i < 3; i++) {
        const x = -room.W / 2 + 3.2 + (i * (room.W / 2 - 6.6)) / 2;
        for (let j = 0; j < 4; j++)
          bottle(
            x + j * 0.124,
            1.13,
            -4.75,
            0.244 + j * 0.019,
            ["#593312", "#2f552b", "#9c651b", "#355932"][j],
            j,
          );
      }
      if (pub) {
        for (const z of [-4.4, 1.2, 6.2]) {
          box(black, -16.49, 2.16, z, 0.13, 1.61, 2.76);
          panel(-16.4, 2.965, z, 2.64, 1.49, gameScreen, Math.PI / 2);
        }
        label(
          "OLD 10   •   BAR & GRILL",
          -8.75,
          3.68,
          -7.82,
          8.4,
          0.85,
          "#211f1d",
          "#ffe4aa",
        );
        label(
          "BISMARCK    /    MANDAN",
          8.5,
          3.61,
          -8.53,
          6.7,
          0.52,
          "#822c27",
        );
        label(
          "BURGERS     •     WINGS     •     PIZZA",
          8.5,
          2.8,
          -8.52,
          8,
          0.61,
          "#282627",
        );
        for (const x of [-14, -9, -4]) {
          box("#50271a", x, 0, -8.02, 0.15, 4.23, 0.29);
          box("#d89f57", x, 0.99, -7.91, 0.023, 2.24, 0.03);
        }
        for (const z of [-5.4, 0, 5.4]) {
          box("#492c22", 16.48, 1.73, z, 0.15, 1.96, 3.76);
          label(
            "OLD 10",
            16.39,
            2.85,
            z,
            3.39,
            1.04,
            black,
            white,
            -Math.PI / 2,
          );
          label(
            "BAR & GRILL",
            16.39,
            2.11,
            z,
            3.39,
            0.45,
            "#862023",
            white,
            -Math.PI / 2,
          );
        }
      }
    }
    const transform = new T.Object3D(),
      color = new T.Color();
    for (const [kind, items] of Object.entries(batches)) {
      const wrapped = items[0][8] !== -1;
      let g;
      if (kind === "oval") g = new T.SphereGeometry(0.5, 10, 6);
      else if (["round", "cup", "drink"].includes(kind))
        g = new T.CylinderGeometry(0.5, kind === "cup" ? 0.38 : 0.5, 1, 12);
      else if (kind === "bag") {
        g = new T.BoxGeometry(1, 1, 1, 4, 4, 1);
        const v = g.attributes.position;
        for (let j = 0; j < v.count; j++) {
          const x = v.getX(j),
            y = v.getY(j);
          v.setZ(
            j,
            v.getZ(j) *
              (0.052 + 0.95 * Math.cos(x * 2.69) * Math.cos(y * 3.13)),
          );
          v.setX(j, x * (1 - 0.084 * Math.cos(3.14 * y)));
        }
        g.computeVertexNormals();
      } else g = new T.BoxGeometry(1, 1, 1);
      const mat = new T.MeshStandardMaterial({
        roughness: 0.59,
        emissive: white,
        emissiveIntensity: 0.035,
      });
      if (wrapped) {
        mat.map = packaging(T);
        mat.emissiveMap = mat.map;
        mat.emissiveIntensity = 0.24;
        g.setAttribute(
          "printOffset",
          new T.InstancedBufferAttribute(
            new Float32Array(
              items.flatMap((a) => [a[8] % 4, 3 - Math.floor(a[8] / 4)]),
            ),
            2,
          ),
        );
        mat.onBeforeCompile = (shader) => {
          shader.vertexShader =
            "attribute vec2 printOffset;\n" +
            shader.vertexShader.replace(
              "#include <uv_vertex>",
              "#include <uv_vertex>\nvMapUv = (printOffset + 0.008 + 0.984 * vMapUv) * 0.25;",
            );
        };
      }
      const mesh = new T.InstancedMesh(g, mat, items.length);
      mesh.name = room.id + " / " + kind;
      mesh.userData.keep = 1;
      items.forEach(([col, x, y, z, w, h, d, ry, tile, rx], j) => {
        transform.position.set(x, y, z);
        transform.rotation.set(rx, ry, 0);
        transform.scale.set(w, h, d);
        transform.updateMatrix();
        mesh.setMatrixAt(j, transform.matrix);
        mesh.setColorAt(j, color.set(col));
      });
      root.add(mesh);
    }
  };
})();

// Gangway posts follow the same grade as the existing steel walking deck.
window.dockWalk = (box, center) => {
  for (let j = 0; j <= 8; j++) {
    const z = 0.4 + 1.8 * j, y = 0.05 - (4.55 * j) / 8;
    for (const side of [-1, 1]) {
      box("steel", center + side * 0.8, y, z, 0.065, 1.06, 0.065);
      box("navy", center + side * 0.8, y + 0.8, z, 0.074, 0.13, 0.074);
    }
    if (j < 8) box("dark", center, y + 0.072, z, 1.49, 0.014, 0.032);
  }
};
