import * as T from "three";
import paths from "./chase.json";
import { makeActor } from "./look/actor.js";
import { stash } from "../stash.js";

export const CHASE_X = 1316, CHASE_Z = -2421;
const X = CHASE_X,
  Z = CHASE_Z,
  blue = "#0056a4",
  ink = "#19334d",
  silver = "#b9c4ca";
function logo(parent, x, y, z, width, angle = 0, reverse = false) {
  const c = document.createElement("canvas");
  c.width = 1536;
  c.height = 286;
  const ctx = c.getContext("2d");
  ctx.scale(5.14, 5.14);
  ctx.translate(620.7899, -56.032);
  paths.forEach((d, i) => {
    ctx.fillStyle =
      i < 4 ? (reverse ? "#52baff" : "#0876c9") : reverse ? "white" : "#142536";
    ctx.fill(new Path2D(d));
  });
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const o = new T.Mesh(
    new T.PlaneGeometry(width, width * 0.186),
    new T.MeshBasicMaterial({ map, alphaTest: 0.32, toneMapped: false }),
  );
  o.position.set(x, y, z);
  o.rotation.y = angle;
  o.userData.keep = 1;
  parent.add(o);
}
export function branch(K, room, shell) {
  const r = room({
    id: "chase",
    theme: "bank",
    name: "Chase Bank",
    x: X,
    z: Z,
    ry: 0,
    W: 26,
    H: 4.35,
    wl: 2,
    wt: 3.55,
    floor: "tile",
    wall: "#f4f1e9",
    lightIndex: 2,
  });
  K.mats.chaseBlue = K.std(blue, { roughness: 0.42 });
  const b = (m, u, y, v, w, h, d, t) =>
    K.box(m, X + u, y, Z + v, w, h, d, 0, t);
  shell(r, b, "stone", "white", 4.6);
  b("conc", 0, -0.22, 0, 29, 0.29, 22);
  b("dark", 0, 4.59, 0, 26.9, 0.22, 18.95);
  b("white", 0, 4.81, 0, 26.6, 0.47, 18.65);
  for (const s of [-1, 1]) {
    b("stone", s * 12, 0, 9.03, 2, 5.06, 0.5, 2);
    b("chaseBlue", s * 3.45, 0, 9.5, 0.5, 4.1, 1.5);
    b("white", s * 4.12, 0, 9.4, 0.88, 4.1, 1.32);
    b("white", s * 12.95, 4.69, 0, 0.45, 1.66, 12);
    logo(K.G, X + s * 13.19, 5.56, Z, 6.4, (s * Math.PI) / 2);
    K.planter(X + s * 8, Z + 10.48, 6.8, 1.15);
    for (let j = 0; j < 3; j++)
      K.cyl(
        "steel",
        X + s * (1.89 + j * 0.83),
        0.07,
        Z + 10.8,
        0.08,
        0.08,
        0.91,
      );
  }
  b("chaseBlue", 0, 3.61, 9.5, 7.2, 0.37, 1.56);
  b("white", 0, 3.98, 9.25, 9.12, 2.17, 2.04);
  b("dark", 0, 6.14, 9.25, 9.35, 0.12, 2.23);
  logo(K.G, X, 5.06, Z + 10.295, 7);
  K.board("PARADISE VALLEY", 2.42, 0.245, X, 3.06, Z + 9.04, 0, "#fff", blue);
  b("glass", 0, 2.64, 8.92, 2.68, 0.95, 0.08);
}
export function lobby({ r, G, box, cyl, skin, block, seat, sign, add, man }) {
  const white = "#f8f6ed",
    wood = "#b57e50",
    dark = "#242c30";
  box(white, 0, 4.26, 0, 25.7, 0.08, 17.67);
  for (let i = -10; i <= 10; i += 2)
    box("#cfcfc8", i, 4.25, 0, 0.018, 0.014, 17.5);
  for (let j = -8; j <= 8; j += 2)
    box("#cfcfc8", 0, 4.25, j, 25.6, 0.014, 0.018);
  for (let u = -11; u < 12; u += 4)
    for (let v = -7; v < 8; v += 4)
      add("lamp", new T.BoxGeometry(1.14, 0.025, 1.14).translate(u, 4.235, v));
  const screen = (u, y, v) => {
    box(dark, u, y, v, 0.27, 0.04, 0.19);
    box(silver, u, y, v, 0.065, 0.23, 0.07);
    box(dark, u, y + 0.18, v, 0.52, 0.33, 0.06);
    box(blue, u, y + 0.2, v + 0.033, 0.47, 0.285, 0.012);
  };
  function plant(u, v) {
    cyl(white, u, 0, v, 0.27, 0.21, 0.51, 20);
    cyl("#563e2d", u, 0.51, v, 0.235, 0.23, 0.02);
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4,
        h = 0.35 + 0.2 * (j % 4);
      const g = new T.SphereGeometry(1, 6, 6)
        .scale(0.078, h * 0.56, 0.045)
        .translate(0, h * 0.5, 0)
        .rotateZ(0.22 + (j % 3) * 0.31)
        .rotateY(a)
        .translate(u, 0.52, v);
      const c = new T.Color(j % 2 ? "#548241" : "#27573d");
      g.setAttribute(
        "color",
        new T.Float32BufferAttribute(
          Array(g.attributes.position.count).fill(c.toArray()).flat(),
          3,
        ),
      );
      add("vc", g);
    }
    block(u, v, 0.48, 0.48);
  }
  function chair(u, v, dir) {
    box(ink, u, 0.13, v, 0.88, 0.32, 0.82);
    box(blue, u, 0.45, v, 0.85, 0.09, 0.79);
    box(blue, u, 0.47, v + dir * 0.37, 0.85, 0.51, 0.13);
    for (const s of [-1, 1]) {
      box(ink, u + s * 0.426, 0.21, v, 0.105, 0.48, 0.8);
      for (const t of [-1, 1])
        box(dark, u + s * 0.34, 0, v + t * 0.31, 0.054, 0.15, 0.055);
    }
    seat(u, v, u, v - dir, 0.54, "lobby chair");
  }
  // Central teller line with a free approach on both sides.
  skin("oak", 0, 0.014, -3.6, 12, 0.019, 9.7, 2);
  skin("walnut", 0, 0.03, -4.2, 11.8, 1.05, 0.8, 1.7);
  box(white, 0, 1.08, -4.2, 12, 0.075, 0.99);
  box(silver, 0, 0.05, -3.79, 11.8, 0.105, 0.06);
  block(0, -4.2, 12, 2.36);
  for (const u of [-5.9, 5.9]) {
    skin("oak", u, 0, -6.41, 0.22, 3.15, 4.3, 1.5);
    block(u, -6.41, 0.22, 4.3);
  }
  box(blue, 0, 3, -6.21, 12.2, 1.2, 4.9);
  logo(G, 0, 3.62, -3.746, 4.35, 0, true);
  skin("oak", 0, 0.04, -8.5, 11.7, 3.33, 0.09, 2);
  box(ink, 0, 1.13, -8.41, 7.85, 1.62, 0.12);
  sign("Welcome to Paradise Valley", 0, 2.43, -8.335, 6, 0.39);
  for (const u of [-4, 0, 4]) {
    screen(u + 0.81, 1.16, -4.25);
    box(blue, u, 0.46, -3.785, 0.56, 0.35, 0.05);
    sign(String(u / 4 + 2), u, 0.635, -3.75, 0.38, 0.25);
    box(dark, u - 0.71, 1.16, -3.99, 0.23, 0.06, 0.28);
    for (let j = 0; j < 3; j++)
      box(silver, u - 0.71, 1.22, -4 + j * 0.056, 0.164, 0.01, 0.036);
    if (u) man(u, -5.12, 0);
  }
  const teller = makeActor("p1", blue);
  teller.o.position.set(0, 0.04, -4.82);
  teller.o.rotation.y = Math.PI;
  teller.o.visible = true;
  teller.back.visible = false;
  G.add(teller.o);
  const bills = new T.Group();
  G.add(bills);
  bills.visible = false;
  for (const [w, h, d, y, c] of [
    [0.183, 0.046, 0.084, 0, "#bfd5a4"],
    [0.166, 0.002, 0.07, 0.024, "#4a815d"],
    [0.039, 0.052, 0.086, 0, "#e9c86f"],
  ]) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshBasicMaterial({ color: c }),
    );
    m.position.y = y;
    bills.add(m);
  }
  r.animate = (dt, t) => {
    const f = Math.min(1, t / 0.8);
    teller.grab(
      "R",
      t > 0 ? new T.Vector3(-0.19, 1.38, 0.15 + f * 0.48) : null,
    );
    teller.step(dt, 0);
    bills.visible = t > 0;
    if (t > 0) {
      bills.position
        .copy(teller.hand.position)
        .applyQuaternion(teller.o.quaternion)
        .add(teller.o.position);
      bills.position.y += 0.04;
      bills.position.lerp(
        new T.Vector3(-0.18, 1.19, -3.78),
        Math.min(1, Math.max(0, (t - 0.88) / 0.53)),
      );
    }
  };
  // Glazed consultation rooms and an open waiting lounge.
  for (const s of [-1, 1]) {
    const u = s * 9.56;
    box(ink, u + s * 0.78, 0, -1.58, 4.36, 0.11, 0.08);
    box(ink, u + s * 0.78, 3.08, -1.58, 4.36, 0.11, 0.08);
    for (const x of [-1.38 * s, 0.78 * s, 2.94 * s])
      box(silver, u + x, 0, -1.58, 0.07, 3.12, 0.08);
    const glass = new T.Mesh(
      new T.BoxGeometry(4.32, 3, 0.035),
      new T.MeshBasicMaterial({
        color: "#91bad5",
        transparent: true,
        opacity: 0.21,
        depthWrite: false,
      }),
    );
    glass.position.set(u + s * 0.78, 1.56, -1.58);
    G.add(glass);
    for (let i = 0; i < 5; i++)
      box("#cadade", u + s * 0.78, 1 + i * 0.074, -1.56, 4.32, 0.047, 0.02);
    block(u + s * 0.78, -1.58, 4.32, 0.09);
    skin("oak", u, 0, -5.6, 2.55, 0.78, 0.89, 1.5);
    block(u, -5.6, 2.55, 0.89);
    screen(u + 0.5, 0.78, -5.6);
    chair(u, -4.45, 1);
    man(u, -6.48, 0);
    sign("Private Client", u, 2.27, -1.52, 2.1, 0.33, { bg: ink });
    box("#426583", u, 0.015, 3.63, 5.85, 0.024, 4.8);
    for (const d of [-1, 1])
      for (const dx of [-1.32, 0, 1.32]) chair(u + dx, 3.63 + d * 1.53, d);
    cyl(wood, u, 0.45, 3.63, 0.78, 0.78, 0.062, 40);
    cyl(dark, u, 0, 3.63, 0.15, 0.34, 0.45);
    block(u, 3.63, 1.32, 1.32);
    for (let j = 0; j < 3; j++)
      box(
        [white, blue, white][j],
        u - 0.35 + j * 0.35,
        0.515,
        3.63,
        0.27,
        0.02,
        0.37,
        j * 0.1,
      );
    // A pair of framed river landscapes in the waiting areas.
    box(ink, s * 12.58, 1.21, 3.62, 0.055, 1.83, 4.44);
    sign(
      (c, w, h) => {
        const sky = c.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, "#508fce");
        sky.addColorStop(0.57, "#ffe7bb");
        sky.addColorStop(0.58, "#8cc3dc");
        sky.addColorStop(1, "#2a6e99");
        c.fillStyle = sky;
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#ffefbc";
        c.beginPath();
        c.arc(w * 0.68, h * 0.41, h * 0.122, 0, 7);
        c.fill();
        for (let j = 0; j < 3; j++) {
          c.fillStyle = ["#8097aa", "#396c80", "#123c54"][j];
          c.beginPath();
          c.moveTo(0, h);
          for (let i = 0; i <= w; i += 4)
            c.lineTo(
              i,
              h *
                (0.49 +
                  j * 0.12 +
                  Math.sin(i * 0.008 + s * j) * 0.061 +
                  Math.sin(i * 0.037) * 0.012),
            );
          c.lineTo(w, h * (0.6 + j * 0.17));
          c.lineTo(0, h * (0.53 + j * 0.17));
          c.fill();
        }
        for (let i = 0; i < 55; i++) {
          c.fillStyle = "#fff6ce85";
          c.fillRect(
            w * 0.6 + Math.sin(i * 31) * i * 2,
            h * (0.71 + i * 0.005),
            12 + i,
            0.9,
          );
        }
      },
      s * 12.54,
      2.12,
      3.62,
      4.27,
      1.68,
      { ry: (-s * Math.PI) / 2 },
    );
    plant(s * 11.89, 6.9);
    plant(s * 5.3, -2.53);
  }
  sign("TELLER", 0, 2.72, -3.985, 1.62, 0.36, { bg: ink });
  for (const u of [-0.65, 0.65]) box(silver, u, 2.9, -4, 0.018, 0.42, 0.018);
  for (const u of [-2.54, 2.54])
    for (const v of [-2.6, 0.31, 3.2]) {
      cyl(silver, u, 0, v, 0.16, 0.2, 0.052);
      cyl(silver, u, 0.05, v, 0.028, 0.028, 0.91);
      if (v < 3) box(blue, u, 0.86, v + 1.445, 0.018, 0.059, 2.89);
    }
}

export function bankService(W, p, game, seating, canVisit) {
  const branch = W.rooms?.find((r) => r.id === "chase");
  if (!branch) return;
  const panel = document.createElement("section"),
    style = document.createElement("style");
  panel.id = "bank-panel";
  panel.hidden = true;
  panel.setAttribute("aria-live", "polite");
  style.textContent = `
 #bank-panel{position:fixed;bottom:112px;left:14px;background:#092347f5;color:white;border-radius:16px;box-shadow:0 8px 32px #02183b45;padding:16px;z-index:12;font:500 14px/1.45 system-ui;width:min(298px,80vw);max-height:44vh;overflow:auto}
 #bank-panel strong{display:block;font-size:17px;margin-bottom:4px}
 #bank-panel button{border:0;background:#e8f4ff;color:#103b74;border-radius:9px;font:700 14px system-ui;padding:12px;margin:10px 6px 0 0;cursor:pointer}
 #bank-panel button:disabled{opacity:.45}
 body.heist #ghud{background:none;left:auto;right:16px;bottom:185px;padding:0;z-index:15}
 body.heist #ghud div{max-width:none}
 body.heist #ghud #gfire{display:block;background:#ffc543;color:#112341;min-width:72px}
 body.heist :is(#ghud p,#gb0,#gb1,#gb2,#gzoom,#wspots,#wcar,#wboat,#wauto,#wpack,#wstash,#wmapb,#wpace){display:none!important}
 @media(max-width:760px){
 body:has(#bank-panel:not([hidden])) :is(#wbar > :not(#wx),#wmapb,#wtip){display:none!important}
 #bank-panel{top:calc(70px + env(safe-area-inset-top));bottom:auto;max-height:28vh;padding:12px;font-size:13px}
 #bank-panel button{margin-top:6px;padding:10px}
 }
 `;
  document.head.append(style);
  document.body.append(panel);
  let balance = 500,
    heist = 0,
    loot = false,
    amount = 0,
    elapsed = 0,
    previous = "",
    notice = "",
    linger = 0;
  const cash = () => "$" + (stash.cash / 100).toFixed(2);
  function show(title, note = "") {
    const id = title + note;
    if (previous === id) return false;
    previous = id;
    panel.hidden = !id;
    panel.replaceChildren();
    const h = document.createElement("strong");
    h.textContent = title;
    panel.append(h, note);
    return true;
  }
  function button(text, action, disabled = false) {
    const b = document.createElement("button");
    b.textContent = text;
    b.disabled = disabled;
    b.onclick = action;
    panel.append(b);
  }
  function finish(win) {
    game.end();
    branch.animate(0, 0);
    heist = 0;
    loot = false;
    amount = 0;
    elapsed = 0;
    if (win) stash.cash += 100000;
    notice = win
      ? "Heist complete · +$1,000"
      : "Heist over · No cash collected";
    linger = 4;
    show(notice, "Game cash " + cash());
  }
  function reset() {
    amount = elapsed = heist = linger = 0;
    loot = false;
    notice = "";
    show("");
    branch.animate(0, 0);
  }
  const play = document.getElementById("heist-play");
  if (play && game)
    play.onclick = () => {
      document.getElementById("games").close();
      reset();
      game.startHeist(X, Z + 13);
      heist = 45;
    };
  function tick(dt) {
    const u = p.x - X,
      v = p.z - Z,
      near = Math.abs(u) < 2.28 && v > -3.85 && v < -1.15;
    if (heist) {
      heist -= dt;
      if (
        !game.on ||
        heist <= 0 ||
        Math.abs(u) > 15 ||
        v < -10 ||
        v > 18 ||
        !canVisit()
      )
        return finish(false);
      if (loot && v > 9.45 && Math.abs(u) < 2) return finish(true);
    } else if (linger > 0) {
      linger -= dt;
      if (linger <= 0) show("");
      return;
    }
    if (
      Math.abs(u) > 20 ||
      Math.abs(v) > 20 ||
      !canVisit() ||
      seating?.active ||
      (!heist && game?.on)
    ) {
      if (amount || previous) reset();
      return;
    }
    if (!near) {
      amount = elapsed = 0;
      notice = "";
    }
    if (amount) {
      elapsed += dt;
      if (elapsed >= 1.6) {
        if (heist) loot = true;
        else {
          balance -= amount;
          stash.cash += amount * 100;
          notice = "$" + amount + " received · " + cash() + " on hand";
        }
        amount = elapsed = 0;
      }
    }
    branch.animate(dt, elapsed);
    if (heist) {
      if (
        show(
          "Bank heist · " + Math.ceil(heist) + "s",
          loot
            ? "Cash collected. Leave through the front door."
            : amount
              ? "Collecting cash…"
              : near
                ? "The teller is ready."
                : "Enter and approach the center teller.",
        )
      ) {
        if (near && !amount && !loot)
          button("Take $1,000", () => {
            if (heist && game.arm === 1) amount = 1000;
          });
        button("End game", () => finish(false));
      }
    } else if (!near) show("");
    else if (amount) show("Teller 2", "Counting out $" + amount + "…");
    else if (
      show(
        notice || "Welcome to Chase",
        "Account $" + balance + " · Game cash " + cash(),
      )
    ) {
      for (const n of [20, 50, 100])
        button(
          "Get $" + n,
          () => {
            if (n <= balance && !amount) amount = n;
          },
          balance < n,
        );
      button(
        "Deposit $20",
        () => {
          if (stash.cash >= 2000 && !amount) {
            balance += 20;
            stash.cash -= 2000;
            notice = "$20 deposited";
          }
        },
        stash.cash < 2000,
      );
    }
  }
  return { tick, reset };
}
