import {makeGamingPanel} from '../../bay-boathouse/panel.js';
import {table as blackjack} from '../../bay-boathouse/cards.js';
import { beers } from "./beer.js";
import { makeActor } from "./look/actor.js";
import { stash, addFood } from "../stash.js";
import { loadPackages, thumbnail } from "./packaging.js";

import { carryMenus } from "./carryout.js";
const menus = {
  ...carryMenus,
  robin: [
    [-10, "Royal Red Robin", 15],
    [-12, "Steak fries", 5],
  ],
  subs: [
    [-1, "#13 Original Italian", 10],
    [-3, "#7 Turkey & Provolone", 10],
    [-5, "#17 Famous Philly", 12],
  ],
  grill: [
    [-10, "Bison burger", 17],
    [-12, "Steak fries", 5],
  ],
  boat: [
    [-11, "Shore lunch", 21],
    ...beers.flatMap(([name, , , count], i) =>
      count === 1 && /^(Busch Light$|Michelob Ultra$|Twisted Tea Original)/.test(name)
        ? [[75 + i, name, 5]]
        : [],
    ),
    [-12, "Steak fries", 5],
  ],
  fish: [
    [-11, "Fish and chips", 18],
    [-12, "Steak fries", 5],
  ],
  smoke: [
    [-10, "Smokehouse cheeseburger", 16],
    [-12, "Steak fries", 5],
  ],
  sunset: [
    [-13, "Pepperoni slices", 9],
    [-12, "Steak fries", 5],
  ],
  tap: [
    [-10, "House burger", 15],
    [-13, "Pepperoni slices", 9],
  ],
};
const money = (n) => "$" + (n / 100).toFixed(2);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function makeSeating({ W, hero, root, p, cam, view, look, busy, atWindow }) {
  const gaming = makeGamingPanel();
  const gameReady = s => !s.game || s.room?.gaming?.ready;
  const seats = [];
  for (const room of W.rooms)
    for (const s of room.seats || []) seats.push({ ...s, room, inside: true });
  for (const s of W.seats) {
    const room =
      s.kind === "patio"
        ? W.rooms
            .filter((r) => menus[r.theme] && distance(s, r) < 39)
            .sort((a, b) => distance(a, s) - distance(b, s))[0]
        : null;
    seats.push({ ...s, room });
  }
  const roomAt = (x, z, y) =>
    y > 8 && Math.abs(x - 1142) < 11 && Math.abs(z + 614) < 22
      ? null
      : W.inside(x, z);
  const btn = (id, key) => {
    const b = document.createElement("button");
    b.id = id;
    b.hidden = true;
    if (key) b.dataset.key = key;
    document.getElementById("wbar").prepend(b);
    return b;
  };
  const menu = btn("table-menu"),
    sit = btn("sit", "J");
  const panel = document.createElement("section");
  panel.id = "waiter";
  panel.setAttribute("aria-live", "polite");
  panel.hidden = true;
  document.body.append(panel);
  const css = document.createElement("style");
  css.textContent = `
 #wbar #sit{background:#ffcc42;color:#14224b}
 body.seated :is(#wcar,#wauto,#wpack,#wboat,#wpace,#wfish,#wtip,#wdeli,#wfsay){display:none!important}
 #waiter{position:fixed;left:16px;bottom:20px;z-index:6;width:min(268px,75vw);padding:16px;border:1px solid #ffffff40;border-radius:17px;background:#101d39f5;color:white;box-shadow:0 8px 28px #03133247;max-height:52vh;overflow:auto;font:500 14px/1.5 system-ui}
 #waiter b{display:block;color:#ffcc42;font-size:12px;letter-spacing:1.2px}
 #waiter strong{display:block;font-size:18px;margin:4px 0 9px}
 #waiter button{display:flex;justify-content:space-between;align-items:center;width:100%;background:#ffffff12;border:0;border-radius:8px;font:inherit;color:white;margin:5px 0;padding:9px;cursor:pointer}
 #waiter button:hover,#waiter button:focus-visible{background:#344f79}
 #waiter button:disabled{opacity:.5}
 #waiter small{display:block;color:#d1dcf0;margin-top:8px}
 @media(max-width:760px){#waiter{bottom:13px;max-height:45vh}body.seated #wpad{display:none!important}}
 `;
  document.head.append(css);
  let seat,
    near,
    previous,
    server,
    route,
    t,
    order,
    phase,
    assets = false;
  let counter = null;
  const cafe=W.rooms.find(q=>q.id==='latte')
  function atPickup(){
    return cafe && atWindow() && Math.abs(p.x-(cafe.x-cafe.W/2-3.5))<3 && Math.abs(p.z-(cafe.z-2))<3.4
  }
  function checkCounter() {
    const drive = atPickup();
    const r = drive ? cafe : busy() ? null : roomAt(p.x, p.z, p.y);
    const next = drive ? r :
      r &&
      carryMenus[r.id] &&
      Math.abs(p.x - r.x) < 3.8 &&
      p.z - r.z > -0.98 &&
      p.z - r.z < 1.65
        ? r
        : null;
    if (next === counter) return;
    counter = next;
    if (!r || !next) {
      panel.hidden = true;
      return;
    }
    const line = say(drive?"Drive-through":"Order at the counter", money(stash.cash) + " game cash");
    for (const [id, name, price] of carryMenus[r.id]) {
      const cost = price * 100,
        b = line("button", name + " · " + money(cost));
      b.disabled = stash.cash < cost;
      b.onclick = () => {
        if (counter !== r || stash.cash < cost || (drive && !atPickup())) return;
        stash.cash -= cost;
        const item = addFood({ ...W.bag.item(id), name, note: r.name });
        const held = !drive && item.hold(item);
        const line = say(
          name,
          (held ? "In your hand" : "In My stash") +
            " · " +
            money(stash.cash) +
            " left",
        );
        line("button", "Order more").onclick = () => {
          counter = null;
          checkCounter();
        };
        line("button", "Done").onclick = () => (panel.hidden = true);
      };
    }
  }
  function say(title, note) {
    panel.hidden = false;
    panel.replaceChildren();
    function line(tag, text) {
      const e = document.createElement(tag);
      e.textContent = text;
      panel.append(e);
      return e;
    }
    line("b", (seat?.room || counter).name);
    line("strong", title);
    if (note) line("small", note);
    return line;
  }
  function ask() {
    phase = "ask";
    menu.hidden = true;
    menu.textContent = "Menu";
    const line = say("What can I get you?");
    for (const option of [
      ...menus[seat.room.theme],
      [24, "Coca-Cola Original Taste", 2.49],
      [30, "Aquafina Purified Water", 1.99],
    ]) {
      const [id, name, price] = option,
        cost = Math.round(price * 100);
      const b = line("button", name);
      const amount = document.createElement("span");
      amount.textContent = money(cost);
      b.append(amount);
      b.disabled = stash.cash < cost || (id >= 0 && !assets);
      b.onclick = () => {
        if (phase !== "ask" || stash.cash < cost) return;
        order = { id, name, cost };
        phase = "kitchen";
        t = 0;
        menu.hidden = true;
        say(
          name,
          "On the way · " + money(cost) + " on delivery. Stand up to cancel.",
        );
      };
    }
    line("small", money(stash.cash) + " game cash · Select an item to order");
    line("button", "No thanks").onclick = () => {
      phase = "leave";
      menu.hidden = false;
      t = 0;
      panel.hidden = true;
    };
  }
  function deliver() {
    phase = "leave";
    t = 0;
    const { id, name, cost } = order;
    order = null;
    if (stash.cash < cost) {
      menu.hidden = false;
      say("Not enough game cash");
      return;
    }
    stash.cash -= cost;
    const item = addFood({
      ...W.bag.item(id),
      name,
      img: id >= 0 ? () => thumbnail(id) : null,
      note: seat.room.name,
    });
    const held = item.hold(item);
    say(
      name,
      (held ? "In your hand" : "In My stash") +
        " · " +
        money(stash.cash) +
        " left",
    );
    menu.hidden = false;
    menu.textContent = "Order again";
  }
  // Choose an unobstructed stretch of aisle beside the chair. Prefer a
  // visible approach on the right, and keep the path on the same floor.
  function approach() {
    const a = seat.yaw,
      dx = -Math.sin(a),
      dz = -Math.cos(a);
    const local = seats.filter((q) => distance(q, seat) < 6);
    if (seat.inside) {
      const r = seat.room,
        c = Math.cos(r.ry),
        s = Math.sin(r.ry);
      for (const [u, , v] of r.folk)
        local.push({
          x: r.x + u * c + v * s,
          z: r.z - u * s + v * c,
          y: seat.y,
        });
    }
    let best,
      score = -Infinity;
    for (const side of [1, -1])
      for (const lateral of [1.14, 1.46, 0.94])
        for (const forward of [1.42, 1, 0.52, 0]) {
          const x = seat.x + dx * forward - dz * side * lateral,
            z = seat.z + dz * forward + dx * side * lateral;
          for (const dir of [a, a + side * 1.57, a + Math.PI]) {
            const u = -Math.sin(dir),
              v = -Math.cos(dir);
            let d = 0;
            for (; d < 2.7; d += 0.18) {
              const X = x + u * d,
                Z = z + v * d;
              if (
                W.solid(X, Z, seat.y) ||
                roomAt(X, Z, seat.y) !== (seat.inside ? seat.room : null) ||
                Math.abs((W.at(X, Z, seat.y) ?? seat.y) - seat.y) > 0.36
              )
                break;
              if (
                local.some(
                  (s) =>
                    Math.abs(s.x - X) < 0.41 &&
                    Math.abs(s.z - Z) < 0.41 &&
                    Math.abs(s.y - seat.y) < 0.5,
                )
              )
                break;
            }
            const rank = d + forward * 0.65 - Math.abs(lateral - 1.14);
            if (d > 0.18 && rank > score) {
              best = { x, z, u, v, d: d - 0.18 };
              score = rank;
            }
          }
        }
    return best || { x: previous.x, z: previous.z, u: 0, v: 0, d: 0 };
  }
  function call() {
    server ??= makeActor("p1", "#881f31");
    if (!server.o.parent) root.add(server.o);
    route = approach();
    phase = "approach";
    t = 0;
    menu.hidden = true;
    panel.hidden = true;
    const angle = Math.atan2(seat.x - route.x, seat.z - route.z);
    look(angle, 0.025);
    loadPackages()
      .then(() => {
        assets = true;
        if (phase === "ask") ask();
      })
      .catch(() => {});
  }
  menu.onclick = call;
  function stand() {
    if (!seat) {
      counter = null;
      panel.hidden = true;
      return;
    }
    gaming.close();
    p.copy(previous);
    p.gy = p.y;
    look(seat.yaw, -0.04);
    seat = near = order = phase = null;
    hero.A.sit = 0;
    hero.A.back.visible = true;
    hero.reset();
    hero.hide();
    if (server) server.o.visible = false;
    menu.hidden = panel.hidden = sit.hidden = true;
    document.body.classList.remove("seated");
  }
  function search(yaw) {
    near = null;
    if (!busy()) {
      const room = roomAt(p.x, p.z, p.y);
      let best = Infinity;
      for (const s of seats) {
        if (
          !gameReady(s) ||
          Math.abs(s.x - p.x) > 4.6 ||
          Math.abs(s.z - p.z) > 4.6 ||
          Math.abs(s.y - p.y) > 0.75 ||
          (s.inside ? s.room : null) !== room
        )
          continue;
        const d = distance(s, p);
        if (d > 4.6) continue;
        const score =
          d +
          (0.72 * ((s.x - p.x) * Math.sin(yaw) + (s.z - p.z) * Math.cos(yaw))) /
            Math.max(0.2, d);
        if (score < best) {
          near = s;
          best = score;
        }
      }
    }
    sit.hidden = !near;
    if (near) sit.textContent = near.game ? (near.game.kind === "blackjack" ? "Play blackjack" : "Play slots") : "Sit down";
  }
  // Every free seat in reach, for the line of text beside it (hud.js picks the one he faces).
  function within() {
    if (seat || busy()) return [];
    const room = roomAt(p.x, p.z, p.y);
    return seats.filter(
      (s) =>
        gameReady(s) &&
        Math.abs(s.x - p.x) < 4.6 &&
        Math.abs(s.z - p.z) < 4.6 &&
        Math.abs(s.y - p.y) < 0.75 &&
        (s.inside ? s.room : null) === room &&
        distance(s, p) < 4.6,
    );
  }
  sit.onclick = () => {
    if (seat) return stand();
    if (!near || !gameReady(near) || busy() || distance(near, p) > 4.6) return;
    counter = null;
    panel.hidden = true;
    seat = near;
    previous = p.clone();
    p.set(seat.x, seat.y, seat.z);
    p.gy = p.y;
    document.body.classList.add("seated");
    sit.textContent = "Stand up";
    look(seat.yaw, seat.game ? (seat.game.kind === "blackjack" ? 0 : -0.04) : -0.12);
    if (seat.game) {phase=null;gaming.open(seat.room.gaming,seat.game)}
    else if (seat.room && menus[seat.room.theme]) call();
  };
  function tick(dt, yaw, pitch) {
    // Staff can open it from inside as well.
    cafe?.slidePickup(atPickup() || (!busy() && Math.abs(p.x-cafe.x+7.6)<1.4 && Math.abs(p.z-cafe.z+2)<1.9),dt);
    if (!seat) {
      checkCounter();
      search(yaw);
      return false;
    }
    if (busy()) {
      stand();
      return false;
    }
    const A = hero.A;
    A.o.visible = hero.behind && !W.bag.holding;
    A.sit = 1;
    A.back.visible = false;
    A.o.position.set(p.x, p.y + seat.h - 0.45, p.z);
    A.o.rotation.set(0, seat.yaw, 0);
    A.step(dt, 0);
    if (A.shade) A.shade.visible = false;
    if (phase) {
      t += dt;
      const travel = 1.85;
      let f =
        phase === "approach"
          ? 1 - t / travel
          : phase === "kitchen"
            ? Math.min(t / travel, (4.6 - t) / travel)
            : phase === "leave"
              ? t / travel
              : 0;
      const d = Math.max(0, Math.min(1, f)) * route.d;
      const x = route.x + route.u * d,
        z = route.z + route.v * d;
      const leaving = phase === "leave" || (phase === "kitchen" && t < 2.3);
      server.o.position.set(x, p.y, z);
      server.o.visible = phase !== "away" && f < 1;
      server.o.rotation.y =
        f > 0 && !leaving
          ? Math.atan2(route.u, route.v)
          : leaving
            ? Math.atan2(-route.u, -route.v)
            : Math.atan2(x - p.x, z - p.z);
      server.step(dt, f > 0 && f < 1 ? route.d / travel : 0);
      if (server.shade) server.shade.visible = false;
      if (phase === "approach" && t >= travel) ask();
      if (phase === "kitchen" && t >= 4.6) deliver();
      if (phase === "leave" && t > 2.7) {
        panel.hidden = true;
        phase = "away";
      }
    }
    // Playing: through his own eyes. At the cards he looks down at the felt, at a machine straight at the reels.
    if (seat.game) {
      A.o.visible = false;
      if (seat.game.kind === "blackjack") blackjack.camera(cam, Math.atan2(Math.sin(yaw - seat.yaw), Math.cos(yaw - seat.yaw)), pitch);
      else {
        cam.position.set(p.x + Math.sin(seat.yaw) * 0.4, p.y + root.position.y + 1.5, p.z + Math.cos(seat.yaw) * 0.4);
        cam.rotation.set(pitch, yaw, 0, "YXZ");
        cam.updateMatrixWorld();
      }
      view.position.copy(cam.position);
      view.quaternion.copy(cam.quaternion);
      view.low = 0;
      return true;
    }
    let back = A.o.visible ? 2.1 : 0;
    while (
      back > 0.7 &&
      roomAt(p.x + Math.sin(yaw) * back, p.z + Math.cos(yaw) * back, p.y) !==
        (seat.inside ? seat.room : null)
    )
      back -= 0.15;
    if (back <= 0.7) {
      back = 0;
      A.o.visible = false;
    }
    cam.position.set(
      p.x + Math.sin(yaw) * back,
      p.y + root.position.y + seat.h + 0.77 + back * 0.38,
      p.z + Math.cos(yaw) * back,
    );
    cam.rotation.set(pitch - (back ? 0.415 : 0), yaw, 0, "YXZ");
    cam.updateMatrixWorld();
    view.position.copy(cam.position);
    view.quaternion.copy(cam.quaternion);
    view.low = 0;
    return true;
  }
  return {
    tap(ray) {
      if (seat || busy()) return false;
      const room = roomAt(p.x, p.z, p.y);
      let best = Infinity;
      for (const s of seats) {
        if (
          !gameReady(s) ||
          Math.abs(s.y - p.y) > 0.65 ||
          distance(s, p) > 4.6 ||
          (s.inside ? s.room : null) !== room
        )
          continue;
        for (const table of [false, true]) {
          if (table && !s.room) continue;
          const offset = table ? (s.kind === "patio" ? 0.98 : 0.72) : 0;
          const target = p
            .clone()
            .set(
              s.x - offset * Math.sin(s.yaw),
              root.position.y + s.y + (table ? 0.76 : s.h + 0.1),
              s.z - offset * Math.cos(s.yaw),
            );
          const miss = ray.distanceToPoint(target);
          if (miss > (table ? 0.61 : 0.42)) continue;
          const score = miss + distance(s, p) * 0.06 + (table ? 0.25 : 0);
          if (score < best) {
            near = s;
            best = score;
          }
        }
      }
      if (!Number.isFinite(best)) return false;
      sit.hidden = false;
      sit.click();
      return !!seat;
    },
    tick,
    stand,
    seats,
    within,
    // sit on exactly this one
    take(s) {
      if (seat || !within().includes(s)) return;
      near = s;
      sit.click();
    },
    // the places along the counter where he is served
    get counter() {
      return counter && !panel.hidden
        ? [-2.4, 0, 2.4].map((u) => ({ x: counter.x + u, y: counter.y ?? p.y, z: counter.z - 1.6 }))
        : null;
    },
    get active() {
      return !!seat;
    },
    get current() {
      return seat;
    },
  };
}
