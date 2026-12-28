// Harbor storefronts. Boxes use base elevation, signs use center elevation.
// Keep all geometry in the game's existing site batches and visibility groups.
window.harborStores = function (box, sign, materials, standard) {
  const blue = "#003a76",
    red = "#d41d38",
    ink = "#092c51";
  for (const [key, color] of Object.entries({
    subBlue: blue,
    subRed: red,
    runBlue: ink,
    runRed: "#d31322",
    runYellow: "#ffce18",
    runGray: "#b5afac",
    runWood: "#ac7047",
    trim: "#e4ded2",
    rubber: "#202223",
  }))
    materials[key] = standard(color, { roughness: 0.54 });
  materials.fishBrick = materials.dkbrick.clone();
  materials.fishBrick.color.set("#8392a2");
  const jersey = { file: "jersey" },
    run = window.runLogo;
  const half = Math.PI / 2;
  function subs(b, x) {
    // A trimmed concrete walk connects the waterside exit to the existing gangway.
    b("conc2", 0, 0.08, -6.9, 2.7, 0.045, 12.8);
    b("conc2", -5, 0.08, -0.62, 12.7, 0.045, 1.8);
    for (const edge of [-1, 1])
      b("subBlue", edge * 1.29, 0.125, -7, 0.055, 0.008, 11);
    sign(
      "BOAT DOCK  →",
      3.6,
      0.55,
      x - 3.4,
      2.85,
      -1.74,
      Math.PI,
      "white",
      blue,
      "bold {}px Arial",
    );
    b("steel", -3.4, 0, -1.52, 0.1, 3.04, 0.1);
    sign(
      "JERSEY MIKE’S  •  SUBS",
      8.4,
      0.83,
      x,
      3.92,
      -32.28,
      Math.PI,
      "white",
      blue,
      "bold {}px Arial",
    );
    b("dark", 0, 5, -23, 36.8, 0.3, 18.9);
    for (const side of [-1, 1]) {
      const face = -23 + side * 9.17,
        yaw = side === 1 ? 0 : Math.PI;
      b("trim", 0, 4.6, face, 36, 1.6, 0.5);
      b("subBlue", 0, 6.2, face, 36.3, 0.19, 0.65);
      b("subRed", 0, 4.52, face, 36, 0.12, 0.58);
      b("dkbrick", 0, 4.4, face, 11, 3.7, 0.85, 2.4);
      b("trim", 0, 8.1, face, 11.3, 0.18, 1.05);
      b("dark", 0, 8.28, face, 11.5, 0.1, 1.15);
      sign(jersey, 5.17, 3.76, x, 6.33, face + side * 0.46, yaw);
      for (const dir of [-1, 1]) {
        b("dkbrick", dir * 17.15, 0, face, 1.7, 6.3, 0.85, 2.4);
        b("trim", dir * 17.15, 6.3, face, 1.85, 0.24, 1);
        sign(
          dir * side < 0 ? "FRESH SLICED" : "GRILLED SUBS",
          8,
          0.81,
          x + dir * 11,
          5.39,
          face + side * 0.28,
          yaw,
          blue,
          null,
          "bold {}px Arial",
        );
      }
    }
    for (const [offset, width] of [
      [-5.25, 7.4],
      [0, 3],
      [8.9, 14.6],
    ]) {
      b("subBlue", offset, 3.6, -12.95, width, 0.14, 2.25);
      b("subBlue", offset, 3.24, -11.84, width, 0.45, 0.12);
      b("white", offset, 3.29, -11.76, width, 0.055, 0.04);
      b("subRed", offset, 3.21, -11.76, width, 0.065, 0.04);
      for (const end of [-1, 1])
        b("steel", offset + end * (width / 2 - 0.18), 3.44, -13, 0.07, 0.16, 2);
    }
    b("dkbrick", -13, 1, -13.98, 7.6, 3.53, 0.33, 2.4);
    sign(jersey, 4.16, 3.03, x - 13, 2.78, -13.78, 0);
    sign(
      "DOCK PICKUP",
      2.4,
      0.36,
      x,
      3.49,
      -11.74,
      0,
      "white",
      null,
      "bold {}px Arial",
    );
  }
  function market() {
    const b = box;
    b("dark", 1113, 4.6, -750, 19, 0.5, 29);
    // Wrap the yellow tower around the end of the glass shopfront.
    b("runWood", 1122.43, 3.32, -750, 1, 1.95, 28.5);
    for (let i = 0; i < 10; i++)
      b("wood", 1122.95, 3.38 + i * 0.18, -750, 0.045, 0.016, 28.5, 0, 2);
    b("runGray", 1122.46, 5.27, -750, 1.2, 0.68, 28.6);
    b("trim", 1122.49, 5.95, -750, 1.4, 0.15, 28.8);
    for (const z of [-763, -737]) b("runGray", 1122.31, 0, z, 0.7, 3.42, 2);
    b("runYellow", 1119.9, 3.28, -760.46, 6.8, 5.08, 8.92);
    b("dark", 1119.9, 8.36, -760.46, 7, 0.32, 9.1);
    b("trim", 1119.9, 8.68, -760.46, 7.68, 0.37, 9.6);
    sign(window.runStack, 4.52, 4.54, 1123.35, 5.96, -760.1, half);
    sign(window.runStack, 4.52, 4.54, 1119.9, 5.96, -764.96, Math.PI);
    b("runRed", 1123.25, 3.12, -750, 2.9, 0.31, 29.65);
    b("runRed", 1119.55, 3.12, -764, 7.6, 0.31, 1.5);
    sign(
      "Welcome",
      4.6,
      0.95,
      1123.02,
      4,
      -750,
      half,
      "white",
      null,
      "italic bold {}px Georgia",
    );
    sign(run, 6.55, 1.8, 1123.02, 4.38, -740.4, half);
    b("white", 1123.15, 0, -756.4, 1.12, 1.65, 2.1);
    sign(
      "ICE",
      1.9,
      0.65,
      1123.74,
      0.53,
      -756.4,
      half,
      "#cb1a22",
      null,
      "bold {}px Arial",
    );
    for (const z of [-756.87, -755.93])
      b("steel", 1123.74, 0.94, z, 0.04, 0.6, 0.84);
    for (const z of [
      -763, -761, -759, -754, -752, -748, -746, -744, -742, -740, -738,
    ]) {
      b("runYellow", 1124.06, 0, z, 0.135, 1, 0.135);
      b("runRed", 1124.06, 0.88, z, 0.14, 0.055, 0.14);
    }
    b("runGray", 1113.1, 0, -764.08, 18.1, 1.36, 0.19);
    b("runWood", 1110.24, 1.36, -764.09, 12.46, 3.22, 0.2);
    for (let i = 1; i < 15; i++)
      b("wood", 1110.24, 1.36 + i * 0.215, -764.202, 12.45, 0.013, 0.035, 0, 2);
    b("runGray", 1119.45, 1.36, -764.09, 5.94, 1.86, 0.22);
    for (let i = 0; i < 4; i++) {
      const x = 1106 + i * 2.7;
      b("steel", x, 0, -764.7, 0.07, 1.9, 0.07);
      sign(
        ["CURBSIDE", "PICKUP", String(i + 1)].join(" "),
        1.8,
        0.51,
        x,
        1.67,
        -764.76,
        Math.PI,
        ink,
        "#ffcf20",
        "bold {}px Arial",
      );
    }
    b("white", 1160, 5, -750, 30, 0.82, 14);
    b("runYellow", 1160, 5.16, -750, 30.1, 0.44, 14.1);
    b("runRed", 1160, 5.02, -750, 30.19, 0.14, 14.19);
    for (const dir of [-1, 1]) {
      sign(
        window.shellMark,
        1.16,
        1.16,
        1160 + dir * 15.11,
        5.53,
        -750,
        dir * half,
      );
      sign(
        window.shellMark,
        1.16,
        1.16,
        1160,
        5.53,
        -750 + dir * 7.11,
        dir > 0 ? 0 : Math.PI,
      );
    }
    for (const x of [1150, 1160, 1170]) {
      b("conc2", x, 0, -750, 1.75, 0.18, 8, 0, 2);
      for (const side of [-1, 1]) {
        sign(
          window.shellMark,
          0.59,
          0.59,
          x,
          3.95,
          -750 + side * 0.4,
          side > 0 ? 0 : Math.PI,
        );
        sign(
          String((x - 1150) / 5 + (side > 0 ? 1 : 2)),
          0.61,
          0.7,
          x,
          3.28,
          -750 + side * 0.4,
          side > 0 ? 0 : Math.PI,
          ink,
          "#ffcf20",
          "bold {}px Arial",
        );
      }
      b("white", x, 0.18, -750, 0.72, 4.82, 0.72);
      b("runGray", x, 0.18, -750, 0.79, 1.2, 0.79);
      for (const dir of [-1, 1]) {
        const z = -750 + dir * 2.3;
        b("white", x, 4.94, z, 1.55, 0.07, 0.52);
        b("runGray", x, 0.18, z, 0.75, 1.1, 1.18);
        for (const side of [-1, 1])
          sign(
            window.shellMark,
            0.51,
            0.51,
            x + side * 0.39,
            0.8,
            z,
            side * half,
          );
        b("white", x, 1.28, z, 0.76, 0.75, 1.18);
        b("runRed", x, 2.03, z, 0.83, 0.23, 1.25);
        b("steel", x, 0.18, z + dir * 1.21, 0.14, 0.92, 0.14);
        for (const side of [-1, 1]) {
          b("rubber", x + side * 0.39, 1.38, z, 0.04, 0.54, 0.83);
          b("glassL", x + side * 0.42, 1.55, z, 0.035, 0.28, 0.49);
          for (let i = -1; i <= 1; i++)
            b(
              ["gold", "green", "subRed"][i + 1],
              x + side * 0.42,
              1.17,
              z + i * 0.23,
              0.05,
              0.12,
              0.18,
            );
          b(
            "rubber",
            x + side * 0.24,
            0.6,
            z + side * 0.74,
            0.065,
            1.35,
            0.065,
          );
          b(
            "rubber",
            x + side * 0.24,
            1.9,
            z + side * 0.66,
            0.065,
            0.065,
            0.22,
          );
          b(
            "rubber",
            x + side * 0.24,
            0.57,
            z + side * 0.66,
            0.065,
            0.065,
            0.22,
          );
        }
      }
    }
    b("stone", 1196, 0, -768, 1.2, 2.6, 5, 0, 2);
    b("runYellow", 1196, 2.6, -768, 1.3, 4.5, 6.4);
    b("runRed", 1196, 7.1, -768, 1.34, 0.17, 6.45);
    for (const dir of [-1, 1]) {
      sign(run, 4.83, 1.62, 1196 + dir * 0.67, 6.22, -768, dir * half);
      sign(
        "REG   3.29⁹",
        5.65,
        1.12,
        1196 + dir * 0.67,
        4.66,
        -768,
        dir * half,
        "#ff7659",
        "#10171d",
        "bold {}px monospace",
      );
      sign(
        "DSL   3.69⁹",
        5.65,
        1.12,
        1196 + dir * 0.67,
        3.4,
        -768,
        dir * half,
        "#77ffaf",
        "#10171d",
        "bold {}px monospace",
      );
    }
  }
  return { subs, market };
};

// The same logo texture is shared by all faces. Sample only the artwork regions
// of the two reference photos, leaving furniture and the service line in 3D.
window.storeArt = (() => {
  const cache = new Map();
  return ({ file, rect, paint }, Texture, sRGB) => {
    const key = JSON.stringify([file, rect, paint]);
    if (cache.has(key)) return cache.get(key);
    const canvas = document.createElement("canvas"),
      photo = new Image();
    // WebGL allocates immutable storage on the first frame, before image load.
    const sizes = {
      robin: [178, 91],
      beer: [340, 156],
      jersey: [345, 251],
      old: [368, 396],
      beachprint: [242, 185],
      menu: [394, 91],
      mural: [508, 493],
    };
    [canvas.width, canvas.height] = sizes[file];
    const texture = new Texture(canvas);
    texture.colorSpace = sRGB;
    texture.anisotropy = 8;
    photo.onload = () => {
      const crop = rect || [0, 0, photo.width, photo.height];
      canvas
        .getContext("2d")
        .drawImage(photo, ...crop, 0, 0, canvas.width, canvas.height);
      if (paint) {
        const c = canvas.getContext("2d"),
          data = c.getImageData(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < data.data.length; i += 4)
          if (data.data[i + 2] < 65)
            data.data[i] = data.data[i + 1] = data.data[i + 2] = 245;
        c.putImageData(data, 0, 0);
      }
      texture.needsUpdate = true;
    };
    photo.src = file + ".png";
    cache.set(key, texture);
    return texture;
  };
})();

window.cornerWindow = (d, L, F) => {
  const x = L.W / 2 - 0.15;
  d("stone", x, 0, 0, 0.3, 0.6, 17.7, 3);
  d("white", x, 3.4, 0, 0.3, F - 3.4, 17.7, 3);
  for (const end of [-1, 1])
    d("dkbrick", x, 0.6, end * 8.15, 0.3, 2.8, 1.4, 2.4);
  for (const layer of ["pf", "pn"]) d(layer + L.id, x, 0.6, 0, 0.05, 2.8, 15);
  for (let i = -4; i <= 4; i++) d("dark", x, 0.6, i * 1.875, 0.14, 2.8, 0.08);
  for (const y of [0.58, 2.95, 3.37]) d("dark", x, y, 0, 0.14, 0.07, 15);
};

window.subShop = (box, block, label, art, globe) => {
  const white = "#f5f1e8",
    steel = "#a8b1b4",
    navy = "#143a59",
    oak = "#b57b47";
  box(white, 0, 4.36, 0, 35.6, 0.14, 17.6);
  for (let z = -8; z < 9; z += 1.2)
    box("#c5c2b9", 0, 4.35, z, 35.6, 0.015, 0.022);
  for (let x = -16; x < 17; x += 2.4) {
    box("#c5c2b9", x, 4.35, 0, 0.022, 0.015, 17.6);
    for (const z of [-6, -1, 4])
      box(white, x, 4.32, z, 1.14, 0.025, 0.56, 0, "vc");
  }
  for (const x of [3, 6.5, 10, 13.5, 16.5])
    for (const z of [-4.4, 0.4, 4.9]) {
      box("#343438", x, 2.68, z, 0.016, 1.7, 0.016);
      globe(x, 2.66, z);
    }
  // Service counter, tile backsplash, deli display, register and snack rack.
  box("#8bb2bc", -9.7, 0, -8.48, 14.8, 4.32, 0.14);
  for (let y = 1; y < 4.3; y += 0.17)
    box("#b3c9cc", -9.7, y, -8.398, 14.8, 0.011, 0.012);
  box(white, -9.7, 0.08, -4.265, 14.78, 0.98, 0.07);
  box("#343939", -9.7, 1.06, -4.55, 14.97, 0.075, 0.89);
  for (let y = 0.22; y < 1; y += 0.18)
    box("#c1bcb1", -9.7, y, -4.225, 14.78, 0.009, 0.01);
  box(white, -9.7, 3.42, -4.65, 15.4, 0.93, 0.29);
  label("SLICED FRESH TO ORDER", -9.7, 3.88, -4.48, 12, 0.8, {
    col: "#63716b",
    g: 0.32,
  });

  box(steel, -14.45, 2.44, -7.99, 3.45, 0.82, 1.32, 0, "sh");
  label("Grilled Fresh", -14.45, 2.84, -7.3, 2.35, 0.48, {
    col: "#bd2032",
    g: 0.38,
  });
  box("#24272a", -8.1, 0.045, -3.94, 3.68, 0.08, 0.54);
  block(-8.1, -3.94, 3.7, 0.56);
  for (let row = 0; row < 4; row++) {
    box(steel, -8.1, 0.14 + row * 0.24, -3.94, 3.65, 0.025, 0.48, 0, "sh");
  }
  // Shiplap, framed beach prints, ledge seating and the story wall.
  box(white, -17.55, 0, 1, 0.12, 4.34, 13);
  for (let y = 0.2; y < 4.3; y += 0.21)
    box("#ccbfae", -17.48, y, 1, 0.012, 0.01, 13);
  for (const z of [-2.65, 1.1, 4.85]) {
    box(oak, -17.45, 1.43, z, 0.08, 2.12, 2.65);
    art("beachprint", null, -17.39, 2.49, z, 2.54, 2, Math.PI / 2);
  }
  box(oak, -17.12, 1, 1, 0.76, 0.09, 11.8);
  block(-17.12, 1, 0.76, 11.8);
  for (let z = -3.7; z < 6.8; z += 1.05) {
    box(steel, -16.36, 0.72, z, 0.42, 0.055, 0.42, 0, "sh");
    for (const dx of [-0.17, 0.17])
      for (const dz of [-0.17, 0.17])
        box(steel, -16.36 + dx, 0, z + dz, 0.035, 0.72, 0.035, 0, "sh");
    block(-16.36, z, 0.44, 0.44);
  }
  for (let y = 0.23; y < 4.3; y += 0.21)
    box("#ccbfae", -14.8, y, 8.61, 5.18, 0.012, 0.02);
  art("jersey", null, -14.8, 2.48, 8.53, 2.78, 2.02, Math.PI);
  box(oak, -10.5, 0, 8.32, 3.4, 4.3, 0.26);
  art("mural", null, -10.5, 2.61, 8.17, 3.39, 3.29, Math.PI);
  art("jersey", null, -4.52, 2.33, -8.11, 2.16, 1.57, 0);
  for (const x of [-15, -12, -9, -6, -3]) {
    box("#262729", x, 2.94, 1, 0.022, 1.42, 0.022);
    globe(x, 2.88, 1);
  }
};

// Beer & Fish occupies the middle parcel, with a double-height glazed dining room.
window.fishFacade = (b, sign, x) => {
  const cyan = "#009dc8",
    white = "#f9f8e9";
  const mural = (c, w, h) => {
    c.scale(w / 420, h / 300);
    c.fillStyle = cyan;
    c.beginPath();
    c.moveTo(18, 157);
    c.quadraticCurveTo(100, 28, 323, 112);
    c.lineTo(401, 57);
    c.lineTo(390, 243);
    c.lineTo(325, 186);
    c.quadraticCurveTo(240, 260, 143, 236);
    c.lineTo(106, 272);
    c.lineTo(88, 219);
    c.quadraticCurveTo(53, 201, 20, 168);
    c.quadraticCurveTo(112, 202, 244, 176);
    c.quadraticCurveTo(110, 188, 18, 157);
    c.fill();
    c.beginPath();
    c.moveTo(130, 90);
    c.lineTo(160, 20);
    c.lineTo(194, 62);
    c.lineTo(223, 10);
    c.lineTo(244, 64);
    c.lineTo(274, 32);
    c.lineTo(286, 104);
    c.fill();
    c.globalCompositeOperation = "destination-out";
    c.beginPath();
    c.arc(105, 125, 16, 0, 7);
    c.fill();
  };
  b("dark", 0, 7.5, -23, 47, 0.34, 18.7);
  for (const side of [-1, 1]) {
    const z = -23 + side * 9.04,
      yaw = side > 0 ? 0 : Math.PI;
    const face = (text, pos, y, w, h, color = white) =>
      sign(
        text,
        w,
        h,
        x + side * pos,
        y,
        z + side * 0.32,
        yaw,
        color,
        null,
        "bold {}px Arial",
      );
    b("fishBrick", 0, 6.19, z, 46, 1.91, 0.42, 2.3);
    b("dark", 0, 8.1, z, 46.4, 0.16, 0.64);
    for (const px of [-22, -10, 10, 22]) {
      b("fishBrick", px, 0, z, 1.95, 7.6, 0.47, 2.3);
      b("dark", px, 3.1, z + side * 0.34, 0.46, 1, 0.36);
      b("white", px, 3.18, z + side * 0.39, 0.32, 0.76, 0.35);
    }
    face("BEER", -3.92, 7.12, 5.25, 1.48);
    face("&", -0.42, 7.12, 1.45, 1.55, cyan);
    face("FISH CO.", 4.25, 7.12, 7.34, 1.48);
    if (side < 0) {
      face("ROBERT’S ALLEY", 5.95, 4.85, 5.18, 0.51);
      face("FARGO   •   ND", 5.95, 4.19, 4, 0.34, cyan);
    }
    for (const dir of [-1, 1]) {
      if (side > 0 || dir > 0)
        face(
          dir < 0 ? "FISH & CHIPS" : "OYSTER BAR",
          dir * 15.8,
          7.1,
          7.2,
          0.72,
        );
      if (side < 0 && dir < 0) continue;
      for (const y of [1.5, 2.61, 3.48, 4.26, 5.25])
        b("dark", dir * 5.25, y, z, 7.55, 0.085, 0.19);
    }
    for (const pos of [-0.92, 0, 0.92])
      b("dark", pos, 2.65, z, 0.085, 3.55, 0.18);
    for (const y of [3.48, 4.26, 5.25]) b("dark", 0, y, z, 2.95, 0.09, 0.18);
    for (let n = -8; n <= 8; n++)
      if (Math.abs(n) > 1 && (side > 0 || n > 0))
        b("dark", n * 1.08, 2.65, z, 0.06, 3.55, 0.17);
    for (const px of [-7, -3, 3, 7, 12, 16, 19]) {
      b("dark", px, 4.31, z + side * 0.53, 0.072, 0.09, 0.85);
      b("dark", px, 4.15, z + side * 0.91, 0.37, 0.17, 0.32);
      b("trim", px, 4.1, z + side * 0.91, 0.29, 0.052, 0.26);
    }
  }
  for (const side of [-1, 1])
    b("glassL", 0, 2.65, -23 + side * 8.85, 2.85, 3.55, 0.05);
  // Solid street wall over the kitchen carries the full logo and fish mural.
  b("fishBrick", 14.6, 0.4, -32.16, 13, 7.1, 0.4, 2.2);

  sign(
    { file: "beer", paint: true },
    7.16,
    3.29,
    x + 14.6,
    5.92,
    -32.53,
    Math.PI,
  );
  const roundel = (words) => (c, w, h) => {
    c.scale(w / 200, h / 200);
    c.strokeStyle = c.fillStyle = "#faf5e8";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(100, 100, 96, 0, Math.PI * 2);
    c.stroke();
    c.font = "bold 36px Georgia";
    c.textAlign = "center";
    words.forEach((line, i) => c.fillText(line, 100, 94 + i * 38, 168));
  };
  for (const side of [-1, 1])
    for (const dir of [-1, 1])
      sign(
        roundel(dir > 0 ? ["OYSTER", "BAR"] : ["FISH", "CHIPS"]),
        1.7,
        1.7,
        x + side * dir * 10,
        5,
        -23 + side * 9.59,
        side > 0 ? 0 : Math.PI,
      );
  sign(mural, 5.7, 3.85, x + 14.6, 2.26, -32.56, Math.PI);
  for (const dir of [-1, 1]) {
    b("trim", dir * 23.08, 3.07, -23, 0.2, 3.9, 8.5);
    sign(
      { file: "beer" },
      8.25,
      3.78,
      x + dir * 23.21,
      5,
      -23,
      (dir * Math.PI) / 2,
    );
  }
};
window.fishRoom = (
  box,
  cyl,
  block,
  label,
  globe,
  art,
  table,
  person,
  room,
  T,
  root,
) => {
  const oak = "#d9ac73",
    navy = "#103978",
    metal = "#20252c";
  box(navy, -12.65, 0.03, -4.25, 20.58, 1, 0.12);
  box(oak, -12.65, 1.03, -4.13, 20.6, 0.075, 0.15);
  for (let x = -22.7; x < -2.5; x += 0.28)
    box("#092c61", x, 0.07, -4.18, 0.012, 0.96, 0.025);
  for (let x = -22; x < -3; x += 4.65) box(oak, x, 0, -7.96, 0.14, 4.45, 0.32);
  for (const x of [-19.5, -12.5, -5.5]) {
    box(metal, x, 2.97, -7.9, 3.56, 1.92, 0.17);
    box("#f2eee6", x, 3.06, -7.8, 3.38, 1.75, 0.04);
    if (x === -12.5) art("beer", null, x, 3.94, -7.75, 3.28, 1.5, 0);
  }
  // Long paired banquettes flank the main dining aisle.
  const pad = "#191f29",
    white = "#fff9ec";
  function booth(x, z, dir) {
    const back = z + dir * 0.97;
    box(navy, x, 0, back, 2.18, 1.31, 0.14);
    box(oak, x, 1.31, back, 2.24, 0.075, 0.18);
    for (let j = -6; j <= 6; j++)
      box(
        "#082956",
        x + j * 0.16,
        0.05,
        back + dir * 0.072,
        0.009,
        1.26,
        0.008,
      );
    for (const end of [-1, 1])
      box(oak, x + end * 1.06, 0, back, 0.055, 1.32, 0.16);
    box(oak, x, 0, z + dir * 0.71, 2.02, 0.41, 0.52);
    box(pad, x, 0.41, z + dir * 0.7, 2.03, 0.095, 0.53);
    box(pad, x, 0.49, z + dir * 0.86, 2.03, 0.67, 0.13);
  }
  for (const x of [-10, -5, 5, 12, 19]) {
    const left = x < 0;
    for (const z of left ? [2.45, 5.05] : [-5.85, -3.25, -0.65, 3.05, 5.65]) {
      for (const dir of [-1, 1]) booth(x, z, dir);
      box(oak, x, 0.706, z, 1.72, 0.06, 0.88);
      cyl(metal, x, 0, z, 0.069, 0.069, 0.71);
      cyl(metal, x, 0, z, 0.31, 0.32, 0.04);
      (room.settings ??= []).push([x, z]);
      block(x, z, 2.18, 2.1);
      const edge = x + (left ? -1 : 1) * 1.08;
      box(navy, edge, 0, z, 0.12, 1.32, 2.1);
      box(oak, edge, 1.32, z, 0.17, 0.07, 2.15);
      for (const s of [-1, 1])
        box(metal, edge, 1.37, z + s * 0.72, 0.06, 2.35, 0.06);
      for (let j = 0; j < 7; j++)
        box(oak, edge, 1.58 + j * 0.34, z, 0.2, 0.073, 2.13);
    }
  }
  for (const x of [-20.6, -17.8, -15, -12.2, -9.4, -6.6, -3.8]) {
    table(x, -0.84, oak);
    if (x < -13) for (const z of [2.45, 5.45]) table(x, z, oak);
  }
  for (const x of [8.5, 15.5, 21.7])
    for (const z of [-5.85, -3.25, -0.65, 3.05, 5.65]) table(x, z, oak);
  for (const [x, z] of [
    [-19, 1],
    [-8, 3.2],
    [7, 5],
    [14, -3.8],
    [17, 4.7],
    [-12, 5],
    [-15.5, 4],
  ])
    person(x, z, x > 0 ? 1.6 : -1.6);
  // White paneling, oak back-bar frames and tiled service returns.
  for (const x of [-22, -16, -9, -3]) {
    box(white, x, 0, -6.48, 1.08, 6.93, 1.19);
    for (let j = -4; j <= 4; j++)
      box("#d3ccc1", x + 0.12 * j, 0, -5.88, 0.009, 6.9, 0.017);
  }
  for (const x of [-19.5, -12.5, -5.5]) {
    for (const d of [-1, 1]) box(oak, x + 1.88 * d, 1, -7.73, 0.15, 4, 0.34);
    for (const y of [1.45, 2.07, 2.86, 4.93])
      box(oak, x, y, -7.72, 3.82, 0.105, 0.39);
  }
  for (const x of [-22.74, -2.38]) {
    box(white, x, 0, -4.6, 0.16, 1.1, 0.94);
    for (let j = 0; j < 9; j++)
      box("#a3a3a3", x, 0.12 * j, -4.6, 0.17, 0.008, 0.93);
  }
  box("#dce0dc", -12.65, 1.107, -4.54, 20.7, 0.021, 0.91);
  for (const x of [-20, -12, -4, 5, 12, 19]) {
    box(metal, x, 4.26, 0, 0.09, 0.1, 15);
    for (const z of [-6, -3, 0, 3, 6]) {
      box(metal, x, 4.31, z, 0.032, 2.93, 0.032);
      const y = 2.86 + 0.17 * Math.cos(x + z);
      box(metal, x, y, z, 0.019, 4.26 - y, 0.019);
      globe(x, y, z);
    }
  }
  for (const z of [-3.28, 1.1, 6.7]) {
    box(metal, 0, 4.41, z, 44, 0.085, 0.085);
    for (let x = -21; x <= 21; x += 2.65) {
      box(metal, x, 3.29, z, 0.018, 1.15, 0.018);
      globe(x, 3.29, z);
    }
  }
  const steel = new T.MeshStandardMaterial({
    color: 0xabb2b6,
    metalness: 0.38,
    roughness: 0.4,
  });
  for (const x of [-16, -2.4, 9, 18]) {
    const duct = new T.Mesh(
      new T.CylinderGeometry(0.26, 0.26, 17.25, 20),
      steel,
    );
    duct.rotation.x = Math.PI / 2;
    duct.position.set(x, 5.68, 0);
    root.add(duct);
    for (let j = -4; j <= 4; j++)
      box("#7a8087", x, 5.42, j * 1.8, 0.52, 0.52, 0.036);
  }
  for (const x of [-12, 5, 15]) {
    cyl(metal, x, 5, 1, 0.045, 0.045, 2.3);
    cyl(metal, x, 4.93, 1, 0.18, 0.18, 0.15);
    for (let i = 0; i < 4; i++)
      box("#899199", x, 5, 1, 3.15, 0.024, 0.112, (i * Math.PI) / 4);
  }
  // Suspended silver catch over the transom.
  const fish = new T.Group();
  const body = new T.Mesh(new T.SphereGeometry(1, 24, 12), steel);
  body.scale.set(1.62, 0.44, 0.34);
  fish.add(body);
  const fin = new T.Mesh(new T.ConeGeometry(0.62, 0.92, 3), steel);
  fin.rotation.z = Math.PI / 2;
  fin.position.x = 1.59;
  fish.add(fin);
  for (const s of [-1, 1]) {
    const eye = new T.Mesh(
      new T.SphereGeometry(0.068, 8, 6),
      new T.MeshBasicMaterial({ color: 0x13253d }),
    );
    eye.position.set(-1.21, 0.085, s * 0.22);
    fish.add(eye);
    box(metal, s, 3.95, -7.43, 0.014, 3.45, 0.014);
  }
  fish.position.set(0, 3.98, -7.43);
  root.add(fish);
  label("Beer & Fish", -0.05, 3.99, -7.075, 1.99, 0.41, {
    font: "Georgia",
    col: "#ffffff",
  });
  for (const x of [-3.3, -4.2]) {
    cyl("#afb6b9", x, 0, 6.4, 0.32, 0.32, 0.68, 24, "sh");
    cyl(oak, x, 0.68, 6.4, 0.33, 0.33, 0.09, 24);
    for (const y of [0.08, 0.48])
      cyl("#757e85", x, y, 6.4, 0.34, 0.34, 0.045, 24);
    block(x, 6.4, 0.65, 0.65);
  }
  label("OYSTER   BAR", -12.4, 5.24, -8, 9, 0.85, {
    col: "#fff",
    bg: "#153573",
  });
};
window.runLogo = (c, w, h, stack = false) => {
  c.scale(w / 1000, h / (stack ? 1000 : 270));
  if (!stack) {
    c.fillStyle = "#ffce18";
    c.fillRect(0, 0, 1000, 270);
  }
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.shadowColor = "#765005";
  c.shadowOffsetY = 4;
  c.shadowBlur = 3;
  c.fillStyle = "#003789";
  c.font = "900 " + (stack ? 340 : 244) + "px Arial";
  c.fillText("ON", stack ? 500 : 197, stack ? 212 : 151, stack ? 660 : 366);
  c.fillText("RUN", stack ? 480 : 757, stack ? 811 : 151, stack ? 790 : 451);
  c.font = "italic bold " + (stack ? 222 : 123) + "px Georgia";
  c.fillText("the", stack ? 500 : 451, stack ? 507 : 141, stack ? 420 : 161);
  c.fillStyle = stack ? "#003789" : "#df1723";
  for (const y of stack ? [369, 625] : [57, 204])
    c.fillRect(stack ? 344 : 380, y, stack ? 312 : 142, stack ? 15 : 10);
};
window.runStack = (c, w, h) => window.runLogo(c, w, h, true);
window.shellMark = (c, w, h) => {
  c.scale(w / 100, h / 100);
  c.fillStyle = "white";
  c.fillRect(0, 0, 100, 100);
  c.fillStyle = "#ffcd05";
  c.strokeStyle = "#db221d";
  c.lineWidth = 5;
  c.beginPath();
  c.arc(50, 47, 39, Math.PI, 2 * Math.PI);
  c.lineTo(85, 67);
  c.lineTo(72, 71);
  c.lineTo(66, 86);
  c.lineTo(34, 86);
  c.lineTo(28, 71);
  c.lineTo(15, 67);
  c.closePath();
  c.fill();
  c.stroke();
  for (let i = -3; i <= 3; i++) {
    c.beginPath();
    c.moveTo(50 + i * 4, 77);
    c.lineTo(50 + 37 * Math.sin(i * 0.46), 47 - 37 * Math.cos(i * 0.46));
    c.lineTo(55 + 37 * Math.sin(i * 0.46), 47 - 37 * Math.cos(i * 0.46));
    c.fillStyle = "#db221d";
    c.fill();
  }
};
