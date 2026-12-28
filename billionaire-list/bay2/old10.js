// Paradise Valley, facing the back bar from the south doors.
window.old10 = ({
  T,
  root,
  box,
  round,
  bottle,
  panel,
  gameScreen,
  wood,
  block,
  table,
  person,
  sign,
}) => {
  const iron = "#19191c",
    leather = "#241b18",
    brass = "#bb8642",
    silver = "#9ca2ac";
  function cutout(...args) {
    panel(...args);
    root.children.at(-1).material.alphaTest = 0.24;
  }
  // Individual lamps along the centerlines of the channel letters.
  cutout(0, 3.85, -4.7, 6.25, 1.42, (c, w, h) => {
    c.scale(w / 1000, h / 230);
    function letter(path, count, loop = false) {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", path);
      const line = new Path2D(path);
      c.lineJoin = "round";
      c.lineCap = "square";
      for (const [width, color] of [
        [61, "#643310"],
        [55, "#ffd077"],
        [47, "#bf7029"],
      ]) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke(line);
      }
      c.save();
      c.shadowBlur = 16;
      c.shadowColor = "#ffdb77";
      c.fillStyle = "#fffbd4";
      for (let i = 0; i < count; i++) {
        const pt = p.getPointAtLength(
          (i * p.getTotalLength()) / (loop ? count : count - 1),
        );
        c.beginPath();
        c.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
        c.fill();
        c.fill();
      }
      c.restore();
    }
    for (const x of [110, 880])
      letter(
        "M" +
          x +
          " 38 q62 0 62 55 v44 q0 55 -62 55 q-62 0 -62 -55 v-44 q0 -55 62 -55Z",
        15,
        true,
      );
    letter("M250 40 V160 Q250 190 285 190 H350", 9);
    letter("M435 40 H470 Q550 40 550 115 Q550 190 470 190 H435 Z", 15, true);
    letter("M680 53 L707 40 V190", 7);
  });
  for (const y of [3.36, 4.28]) box(iron, 0, y, -4.8, 6, 0.055, 0.065);
  for (let i = -3; i <= 3; i++)
    box(iron, i * 0.88, 3.36, -4.8, 0.045, 1.54, 0.05);
  // Timber joists, spiral ducts and barrel-stave pendants.
  box("#111015", 0, 5, 0, 33.5, 0.1, 17.6);
  for (let i = -23; i <= 23; i++)
    wood("walnut", i * 0.7, 4.7, 0, 0.105, 0.33, 17.4);
  const metal = new T.MeshStandardMaterial({
    color: 0x94949a,
    metalness: 0.32,
    roughness: 0.37,
  });
  for (const z of [-6.1, 0.55, 6.8]) {
    const pipe = new T.Mesh(
      new T.CylinderGeometry(0.23, 0.23, 33.2, 24),
      metal,
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 4.42, z);
    root.add(pipe);
    for (let i = -10; i <= 10; i++)
      box("#71717c", i * 1.56, 4.19, z, 0.04, 0.46, 0.46);
  }
  const bulb = new T.SphereGeometry(0.117, 12, 8),
    glow = new T.MeshBasicMaterial({ color: 0xffdf9b, toneMapped: false });
  function pendant(x, z) {
    round(iron, x, 3.36, z, 0.013, 1.68);
    for (let i = 0; i < 14; i++) {
      let a = (i * Math.PI) / 7;
      box(
        i % 2 ? "#b0743a" : "#895027",
        x + 0.34 * Math.sin(a),
        2.8,
        z + 0.34 * Math.cos(a),
        0.098,
        0.68,
        0.042,
        a,
      );
    }
    for (const y of [2.89, 3.31])
      for (let i = 0; i < 14; i++) {
        let a = (i * Math.PI) / 7;
        box(
          iron,
          x + 0.366 * Math.sin(a),
          y,
          z + 0.366 * Math.cos(a),
          0.17,
          0.054,
          0.02,
          a,
        );
      }
    round(iron, x, 3.41, z, 0.33, 0.04);
    const light = new T.Mesh(bulb, glow);
    light.position.set(x, 3.04, z);
    root.add(light);
  }
  function court(c, w, h) {
    c.fillStyle = "#dba867";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < h; i += 9) {
      c.fillStyle = "#94562640";
      c.fillRect(0, i, w, 1);
    }
    c.fillStyle = "#142c52";
    c.fillRect(0, 0, w, 48);
    c.fillRect(0, h - 48, w, 48);
    c.lineWidth = 5;
    c.strokeStyle = "white";
    c.beginPath();
    c.moveTo(512, 48);
    c.lineTo(512, h - 48);
    c.stroke();
    function circle(x, y, r, col) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
      c.stroke();
    }
    circle(512, h / 2, 65, "#243b65");
    for (let side of [0, 1]) {
      c.save();
      if (side) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      circle(44, h / 2, 209, "#ca924a");
      c.fillStyle = "#a72a33";
      c.fillRect(0, h / 2 - 77, 180, 154);
      c.strokeRect(0, h / 2 - 77, 180, 154);
      circle(180, h / 2, 57, "#a72a33");
      c.restore();
      for (let i = 0; i < 5; i++)
        circle(
          151 + i * 63 + side * 42,
          99 + ((i * 161) % 373) + side * 17,
          16,
          side ? "#fff" : "#163460",
        );
    }
    circle(360, 230, 11, "#ff7712");
    c.font = "bold 29px Arial";
    c.fillStyle = "white";
    c.fillText(
      "HOME    52          AWAY    46          3RD     05:24",
      170,
      h - 13,
    );
  }
  function tv(x, z, yaw = 0) {
    box(iron, x, 1.94, z, 2.82, 1.64, 0.13, yaw);
    panel(
      x + 0.07 * Math.sin(yaw),
      2.76,
      z + 0.07 * Math.cos(yaw),
      2.68,
      1.5,
      x < 0 != z < -8 ? court : gameScreen,
      yaw,
    );
  }
  box("#b3ada9", 0, 0, -8.18, 9.6, 3.8, 0.4);
  wood("walnut", 0, 0, -7.58, 9.55, 0.98, 0.8);
  box(silver, 0, 0.98, -7.58, 9.6, 0.06, 0.9);
  block(0, -7.8, 9.6, 1.3);
  box("#463332", 0, 2.04, -7.89, 2.85, 1.47, 0.15);
  sign("10", 0.26, 2.78, -7.79, 1.8, 1.43, {
    col: "#de8353",
    wt: 900,
    k: 1.21,
  });
  sign(["O", "L", "D"], -0.89, 2.78, -7.79, 0.38, 1.2, { col: "#89c5cc" });
  for (let j = 0; j < 3; j++) {
    const y = 1.04 + j * 0.158,
      z = -7.31 - j * 0.215;
    box("#674448", 0, y, z, 3.34, 0.125, 0.21);
    box(j % 2 ? "#8a62fd" : "#ef538e", 0, y + 0.12, z + 0.1, 3.34, 0.03, 0.025);
    for (let i = 0; i < 24; i++)
      bottle(
        (i - 11.5) * 0.135,
        y + 0.15,
        z,
        0.31 + ((i * 7 + j) % 5) * 0.027,
        ["#693c1b", "#ae5b22", "#315041", "#683324", "#969eab"][(i + j) % 5],
        i,
      );
  }
  // Wraparound counter, taps, registers and high-backed bar chairs.
  function counter(x, z, w, d) {
    wood("walnut", x, 0, z, w, 1.04, d);
    wood("oak", x, 1.04, z, w + 0.26, 0.095, d + 0.26);
    block(x, z, w + 0.26, d + 0.26);
  }
  counter(0, -3.55, 10, 0.86);
  for (let i = -21; i <= 21; i++)
    box(iron, i * 0.23, 0.02, -3.1, 0.213, 1, 0.05);
  box(brass, 0, 0.21, -3, 9.94, 0.036, 0.04);
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.87;
    box(leather, x, 0.7, -2.55, 0.465, 0.092, 0.45);
    for (let s of [-1, 1]) {
      for (let t of [-1, 1])
        box(
          iron,
          x + s * 0.19,
          0,
          -2.55 + t * 0.18,
          0.04,
          t > 0 ? 1.16 : 0.7,
          0.04,
        );
      box(leather, x, 0.97 + s * 0.08, -2.35, 0.445, 0.129, 0.045);
    }
    box(iron, x, 0.27, -2.74, 0.4, 0.035, 0.035);
  }
  block(0, -2.55, 9.17, 0.44);
  // a painted glow, not a lamp: one real lamp makes every surface on the whole map stop and rebuild its shader
  const pink = document.createElement("canvas");
  pink.width = pink.height = 64;
  const pc = pink.getContext("2d"),
    pg = pc.createRadialGradient(32, 32, 1, 32, 32, 32);
  pg.addColorStop(0, "rgba(255,121,151,.42)");
  pg.addColorStop(0.5, "rgba(255,121,151,.13)");
  pg.addColorStop(1, "rgba(255,121,151,0)");
  pc.fillStyle = pg;
  pc.fillRect(0, 0, 64, 64);
  const accent = new T.Mesh(
    new T.PlaneGeometry(4.6, 3),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(pink),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  accent.position.set(0, 1.91, -6.86);
  root.add(accent);
  for (let s of [-1, 1]) {
    counter(s * 4.57, -5.35, 0.86, 2.48);
    tv(s * 3.18, -7.88);
    tv(s * 11.8, -8.45);
    for (let z of [-4.8, 3.8]) tv(16.48 * s, z, (-s * Math.PI) / 2);
    let x = s * 3.25;
    box("#cbc7bf", x, 1.135, -3.55, 0.51, 0.124, 0.39);
    box(iron, x, 1.259, -3.55, 0.085, 0.2, 0.1);
    box(iron, x, 1.36, -3.55, 0.49, 0.29, 0.05);
    box("#61819b", x, 1.39, -3.52, 0.43, 0.231, 0.01);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 7 - j; i++)
        round(
          "#ab222b",
          x + s * (0.4 + j * 0.14),
          1.135 + i * 0.048,
          -3.5,
          0.061,
          0.113,
        );
    for (let i = 0; i < 7; i++) {
      const a = s * (0.73 + i * 0.165);
      round(silver, a, 1.135, -3.61, 0.026, 0.32);
      round(
        ["#de8633", iron, "#aa292a", "#f9e6bf"][i % 4],
        a,
        1.455,
        -3.61,
        0.038,
        0.164,
      );
      box(silver, a, 1.36, -3.67, 0.03, 0.035, 0.12);
    }
    for (let i = 0; i < 3; i++)
      bottle(
        s * (2.21 + i * 0.14),
        1.135,
        -3.45,
        0.23,
        ["#a62b17", "#603518", "#cd8824"][i],
        i,
      );
    wood("oak", 16.56 * s, 0.02, 0, 0.12, 1.16, 17.2);
    wood("oak", 10.65 * s, 0.02, -8.54, 11.7, 1.16, 0.1);
    for (const x of [9, 12, 15])
      for (const z of [-6, -2, 2, 6]) {
        table(s * x, z, "#492e24");
        if (x !== 12) pendant(s * x, z);
      }
    for (const x of [3, 5.4]) {
      table(s * x, 5.15, "#412821");
      wood("oak", s * x, 0, 4.18, 2.25, 1.16, 0.13);
      block(s * x, 4.18, 2.25, 0.13);
      pendant(s * x, 5.15);
    }
    for (const z of [-2, 2]) pendant(s * 5.6, z);
    person(s * 2.4, -4.64, 0);
    person(s * 10.5, 1.2, s * 1.56);
    person(s * 13.5, -3, s * 2);
    cutout(s * 6.79, 3.18, -8.47, 2.93, 1.19, (c, w, h) => {
      const col = s < 0 ? "#ff463a" : "#20e379";
      c.strokeStyle = col;
      c.shadowColor = col;
      c.shadowBlur = 22;
      c.lineWidth = 10;
      c.beginPath();
      c.ellipse(w / 2, h / 2, 449, 156, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = "#fffbce";
      c.font = "italic bold 133px Georgia";
      c.textAlign = "center";
      c.fillText(s < 0 ? "Coors Light" : "Miller Lite", 512, 250, 750);
    });
  }
};
