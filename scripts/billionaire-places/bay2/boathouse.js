import { BoxGeometry, Vector3 } from "three";
import { DEN, VIEW } from "../../bay-boathouse/layout.mjs";
const rise = 5.4,
  steps = 30,
  run = 10;
const tables = [-15, -10, -5, 0, 5, 10, 15];
const deck = 10.5;
// The east strip faces west. u runs along the waterfront, v toward the bay.
export function barFloor(x, z, y) {
  const u = z + 614,
    v = 1142 - x;
  if (Math.abs(u-15)<1.42 && v>=-3.5 && v<=6.5 && (y<9.9 || v< -1.8))
    return 5.2 + (deck-5.2)*(6.5-v)/run;
  if (u > 18.1 && u < 21.2 && v >= 0 && v <= run)
    return deck - (rise * v) / run;
  if (
    y > 8 &&
    ((Math.abs(u) < 18.1 && Math.abs(v) < 9.1) ||
      (u >= 18 && u < 21.2 && v >= -3 && v <= 0))
  )
    return deck;
}
export function barSolid(x, z, y) {
  const u = z + 614,
    v = 1142 - x;
  // Separate the stair from both floors, leaving the upper landing open.
  if (u>13.48 && u<16.52 && v>=-3.5 && v<6.5) {
    if(y<8 && v< -2) return true;
    if(y>9.9 && v>=-1.8) return v<3.5;
    return Math.abs(u-15)>1.04;
  }
  if (u >= 17.99 && u <= 21.55 && v >= -3.3 && v < 10) {
    if (v >= 0) return u < 18.45 || u > 20.92;
    if (y > 8) return v < -2.68 || u > 20.92;
    return; // the gambling room is underneath, inside.js knows its walls
  }
  if (y > 8 && Math.abs(u) < 18.6 && Math.abs(v) < 9.6) {
    if (u > 17.6 && v < -0.25 && v > -2.65) return false;
    return (
      Math.abs(u) > 17.58 ||
      Math.abs(v) > 8.52 ||
      (Math.abs(u) < 10.4 && v < -4.45) ||
      tables.some((t) => Math.hypot(t - u, 5.75 - v) < 0.72)
    );
  }
}
export function boathouse(K, X) {
  const b = (m, u, y, v, w, h, d) => K.box(m, X + u, y, v - 23, w, h, d),
    sign = (s, w, h, u, y, v, a = 0) =>
      K.board(s, w, h, X + u, y, v - 23, a, "#fff1bd", "#102b43"),
    post = (u, v, h) => b("dark", u, rise, v, 0.12, h, 0.12);
  // The deck and its supporting slab share a real opening above the flight.
  for (const [m,y,h,w,d] of [["navy",5,.34,18.2,9.2],["wood",5.34,.06,18,9]]) {
    for(const [a,c,f,g] of [[-w,13.6,-d,d],[16.4,w,-d,d],[13.6,16.4,-d,-3.5],[13.6,16.4,3.3,d]])
      b(m,(a+c)/2,y,(f+g)/2,c-a,h,g-f);
  }
  for(let i=0;i<steps;i++){
    const v=6.5-(i+.5)*run/steps,h=.1+5.3*(i+1)/steps;
    b("wood",15,.1,v,2.8,h-.1,run/steps);
    b("gold",15,h-.028,v+.16,2.8,.03,.025);
    for(const u of [13.65,16.35]){
      if(i%3===0)b("dark",u,h,v,.055,1.04,.055);

    }
  }
  for(const u of [13.63,16.37]){
    K.add("wood",new BoxGeometry(.09,.1,Math.hypot(run,5.3)).rotateX(Math.atan2(5.3,run)).translate(X+u,3.86,1.5-23));
    for(let j=0;j<=6;j++)post(u,-3.45+j*1.12,1.1);
    for(const h of [.34,.7,1.06])b("dark",u,rise+h,-.1,.055,.06,6.8);
  }
  for(const h of [.34,.7,1.06])b("dark",15,rise+h,3.29,2.8,.06,.055);
  sign("UPSTAIRS",2.7,.48,15,4.74,3.52);
  sign("←  BAR  •  PATIO",3.7,.72,15,7.28,-8.52);
  sign("DOWNSTAIRS",2.7,.42,15,6.1,3.34);
  // Open-front taproom, shaded porch, backlit bottle racks and brass taps.
  b("dkbrick", 0, rise, -8.75, 36, 4.15, 0.4);
  b("navy", 0, 9.55, -4.6, 36.65, 0.33, 9.4);
  b("wood", 0, 9.43, -4.6, 36.4, 0.12, 9.3);
  for (const s of [-1, 1]) {
    b("wood", s * 17.87, rise, -6.6, 0.25, 4.15, 4.3);
    for (const u of [5.9, 11.2, 17.7])
      b("wood", s * u, rise, -0.25, 0.23, 4.15, 0.23);
    for (const u of [4, 12]) {
      b("stone", s * u, rise, 8.4, 3, 0.53, 0.62);
      b("hedge", s * u, 5.91, 8.4, 2.85, 0.46, 0.51);
    }
    for (const v of [-4, -2, 0, 2, 4, 6, 8])
      if (s < 0 || v > 0) post(s * 17.86, v, 1.13);
    for (const h of [0.21, 0.54, 0.87, 1.12]) {
      b("dark", 0, rise + h, 8.85, 36, 0.045, 0.055);
      b(
        "dark",
        s * 17.86,
        rise + h,
        s < 0 ? 2.2 : 4.42,
        0.055,
        0.05,
        s < 0 ? 13.4 : 8.85,
      );
    }
  }
  for (let u = -18; u <= 18; u += 2) post(u, 8.85, u % 6 === 0 ? 3.94 : 1.16);
  for (let u = -18; u < 18; u += 6)
    K.strand(
      new Vector3(X + u, 9.3, -14.15),
      new Vector3(X + u + 6, 9.3, -14.15),
      0.43,
      9,
    );
  for (const u of tables) K.umb(X + u, -17.25, u % 2 ? "navy" : "gold", rise);
  b("wood", 0, rise, -5, 20, 1.08, 0.76);
  b("dark", 0, 6.48, -5, 20.25, 0.11, 1.03);
  b("gold", 0, 5.59, -4.44, 20, 0.045, 0.045);
  for (let i = -9; i <= 9; i++) {
    const u = i * 1.02;
    for (const [h, r, d, m] of [
      [0, 0.23, 0.05, "dark"],
      [0.05, 0.045, 0.68, "steel"],
      [0.73, 0.225, 0.09, "navy"],
    ])
      K.cyl(m, X + u, rise + h, -26.97, r, r, d, 14);
    K.seats.push({
      x: 1145.97,
      y: deck,
      z: -614 + u,
      h: 0.82,
      yaw: -Math.PI / 2,
      kind: "patio",
      upper: true,
    });
    if (i % 3 === 0) {
      b("gold", u, 6.59, -5, 0.1, 0.44, 0.1);
      b("steel", u, 6.94, -5, 0.52, 0.07, 0.09);
      for (const s of [-1, 1])
        b(s === 1 ? "rust" : "navy", u + s * 0.19, 7, -5, 0.055, 0.17, 0.055);
    }
  }
  for (const u of [-7, 7])
    for (let j = 0; j < 3; j++) {
      const y = 6.39 + j * 0.59;
      b("wood", u, y, -8.29, 5.7, 0.07, 0.45);
      for (let i = 0; i < 22; i++) {
        const a = u - 2.55 + 0.24 * i,
          m = ["green", "bronze", "gold", "glass"][i % 4];
        b(m, a, y + 0.07, -8.21, 0.102, 0.28, 0.1);
        b("white", a, y + 0.13, -8.15, 0.104, 0.105, 0.023);
        b(m, a, y + 0.35, -8.21, 0.044, 0.102, 0.044);
      }
    }
  for (const u of [-6, 3]) K.man(X + u, -29.45, rise);
  sign("THE BOATHOUSE", 7.7, 1.2, 0, 7.78, -8.49);
  sign("BAY BAR   •   COLD BEER   •   SUNSET PATIO", 10, 0.72, 0, 9.37, 0.17);
  sign("THE BOATHOUSE", 14, 1.65, 0, 7.61, -9.02, Math.PI);
  sign("THE BOATHOUSE", 11, 0.96, 0, 5.01, 9.29);
  sign("UPPER DECK   →", 4, 0.59, 14, 4.43, 9.13);
  // The gambling room: one storey against the south end, in the same siding, with a long window toward the bay.
  {
    const x0 = DEN.u - DEN.W / 2, x1 = DEN.u + DEN.W / 2, z0 = DEN.v - DEN.hd, H = DEN.shell,
      g0 = DEN.u + VIEW.a0, g1 = DEN.u + VIEW.a1,
      // the floor inside is 10 cm above the plaza
      y0 = VIEW.y0 + 0.1, y1 = VIEW.y1 + 0.12,
      side = (u, y, v, w, h, d) => {
        if (y < 1) K.box("stone", X + u, y, v - 23, w, Math.min(1, y + h) - y, d + 0.04, 0, 3);
        const lo = Math.max(1, y);
        if (y + h > 1) K.box("white", X + u, lo, v - 23, w, y + h - lo, d, 0, 3);
      },
      end = (u, w) => {
        K.box("stone", X + u, 0, DEN.v - 23, w + 0.04, 1, DEN.hd * 2, 0, 3);
        K.box("white", X + u, 1, DEN.v - 23, w, H - 1, DEN.hd * 2, 0, 3);
      };
    side((x0 + x1) / 2, 0, z0 + 0.14, x1 - x0, H, 0.26);
    end(x1 - 0.13, 0.26);
    side((x0 + g0) / 2, 0, -0.14, g0 - x0, H, 0.26);
    side((g1 + x1) / 2, 0, -0.14, x1 - g1, H, 0.26);
    side((g0 + g1) / 2, 0, -0.14, g1 - g0, y0, 0.26);
    side((g0 + g1) / 2, y1, -0.14, g1 - g0, H - y1, 0.26);
    for (const m of ["pfden", "pnden"]) b(m, (g0 + g1) / 2, y0, -0.12, g1 - g0, y1 - y0, 0.04);
    for (let i = 0; i <= 4; i++) b("dark", g0 + ((g1 - g0) * i) / 4, y0, -0.1, 0.1, y1 - y0, 0.2);
    for (const y of [y0 - 0.06, y1]) b("dark", (g0 + g1) / 2, y, -0.05, g1 - g0 + 0.2, 0.1, 0.3);
    b("navy", (x0 + x1) / 2 + 0.2, H, DEN.v - 0.1, DEN.W + 0.3, 0.3, DEN.hd * 2 + 0.44);
    sign("THE BACK ROOM", 4.6, 0.56, (g0 + g1) / 2, 3.86, 0.02);
  }
  // Stair and recessed landing, with continuous stepped handrails.
  b("wood", 19.6, 5.13, -1.5, 3.2, 0.27, 3);
  for (const u of [18.22, 21.1])
    for (const v of [-2.9, -0.1]) b("dark", u, DEN.shell + 0.2, v, 0.12, 5.2 - DEN.shell, 0.12);
  for (const h of [0.4, 1.02]) {
    b("dark",17.86,rise+h,-3.64,.065,.075,1.45);
    b("dark", 19.6, rise + h, -2.94, 3.2, 0.075, 0.075);
    b("dark", 21.1, rise + h, -1.5, 0.075, 0.075, 3);
  }
  for (let i = 0; i < steps; i++) {
    const v = run * (1 - (i + 0.5) / steps),
      h = (rise * (i + 1)) / steps;
    b("wood", 19.6, 0, v, 3.2, h, run / steps);
    b("gold", 19.6, h - 0.028, v + 0.16, 3.16, 0.03, 0.026);
    for (const u of [18.22, 21.1]) {
      b("dark", u, h, v, 0.065, 1.04, 0.065);
      b("dark", u, h + 0.97, v, 0.085, 0.086, 0.37);
    }
  }
  for (const u of [18.22, 21.1]) post(u, -2.92, 1.08);
  post(21.1, 0, 1.08);
}
