import { sandwich } from "./bay2/sandwich.js";
import * as T from "three";
import { light } from "./bay2/look/roomlight.js";
import { chamfer } from "./bay2/look/goods.js";
import { stash, addFood } from "./stash.js";
// Jersey Mike's: walk up to the counter, pick a sub, watch it get made, and it goes in the backpack.
const $ = (i) => document.getElementById(i),
  MENU = [
    {
      n: "#13 Original Italian",
      s: "Italian sub",
      p: 10,
      meat: ["#c96f5c", "#b4483c", "#d98a78"],
      hot: 0,
    },
    {
      n: "#7 Turkey & Provolone",
      s: "Turkey and provolone sub",
      p: 10,
      meat: ["#e8cdb4", "#e2c2a6", "#ecd6c0"],
      hot: 0,
    },
    {
      n: "#17 Famous Philly",
      s: "Famous Philly",
      p: 12,
      meat: ["#7a4a30", "#6b3d27", "#8a5a3c"],
      hot: 1,
    },
  ];
const PIC =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M5 27c0-9 9-13 19-13s19 4 19 13z" fill="#d39a55"/><path d="M4 27h40l-3 5H7z" fill="#6fa347"/><path d="M6 31h36v3H6z" fill="#f2d27a"/><path d="M6 34h36c0 5-3 7-7 7H13c-4 0-7-2-7-7z" fill="#c98b45"/></svg>',
  );
export function makeDeli({ W, hero, p, root }) {
  const box = $("wdeli"),
    room = W.rooms.find((r) => r.theme === "subs");
  if (!box || !room) return null;
  let near = false,
    pick = null,
    way = true,
    side = false,
    making = false,
    say = "",
    key = "";
  const M = (c, r = 0.8) =>
      light(new T.MeshStandardMaterial({ color: c, roughness: r, side: 2 })),
    spot = new T.Group();
  spot.visible = false;
  spot.userData.move = 1;
  root.add(spot);
  const [X, Z] = hero.world(room, room.deliU + 0.12, -4.27),
    Y = 5.2;
  spot.position.set(X, Y + 1.135, Z);
  spot.rotation.y = room.ry;
  // the sub on the board, layer by layer
  function build(id) {
    spot.traverse((o) => {
      if (o.userData.layer) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    spot.clear();
    const paper = new T.Mesh(chamfer(0.46, 0.003, 0.3, 0.001), M("#f4f1e8"));
    paper.userData.layer = true;
    spot.add(paper);
    const layers = sandwich(id);
    for (const layer of layers) {
      layer.visible = false;
      layer.userData.layer = true;
      spot.add(layer);
    }
    return layers;
  }
  const ui = () => {
    const k = [near, pick, way, side, making, say, stash.cash].join();
    if (k === key) return;
    key = k;
    box.hidden = !near && !making;
    if (box.hidden) return;
    box.replaceChildren();
    const el = (t, x, c) => {
        const e = document.createElement(t);
        if (c) e.className = c;
        if (x) e.textContent = x;
        box.append(e);
        return e;
      },
      btn = (a, b, f, on, c) => {
        const e = el("button", "", c);
        e.type = "button";
        const s = document.createElement("span");
        s.textContent = a;
        e.append(s);
        if (b) {
          const q = document.createElement("span");
          q.textContent = b;
          e.append(q);
        }
        if (on != null) e.setAttribute("aria-pressed", on);
        e.onclick = f;
      };
    el("h2", "Jersey Mike’s");
    if (making) {
      el("p", say).setAttribute("role", "status");
      return;
    }
    el(
      "p",
      say ||
        "What can we make you? You have $" +
          (stash.cash / 100).toFixed(2) +
          ".",
    );
    MENU.forEach((m, i) =>
      btn(
        m.n,
        "$" + m.p,
        () => {
          pick = pick === i ? null : i;
          say = "";
          ui();
        },
        pick === i,
      ),
    );
    if (pick != null) {
      btn(
        "Mike’s Way: onions, lettuce, tomatoes, vinegar, oil and spices",
        way ? "Yes" : "No",
        () => {
          way = !way;
          ui();
        },
        way,
      );
      btn(
        "Chips and a drink",
        side ? "Added" : "$4",
        () => {
          side = !side;
          ui();
        },
        side,
      );
      btn(
        "Order it, $" + (MENU[pick].p + (side ? 4 : 0)),
        "",
        order,
        null,
        "go",
      );
    }
  };
  const order = () => {
    const m = MENU[pick],
      c = (m.p + (side ? 4 : 0)) * 100;
    if (hero.scene || making) return;
    if (c > stash.cash) {
      say = "That is more than you have left.";
      ui();
      return;
    }
    stash.cash -= c;
    making = true;
    say = "Coming right up.";
    ui();
    const id = -(2 * pick + (way ? 1 : 2)),
      L = build(id),
      r = room,
      U = r.deliU,
      [x, z] = hero.world(r, U - 0.3, -3.5),
      [a0, a1] = hero.world(r, 0, -1),
      face = Math.atan2(-(a0 - r.x), -(a1 - r.z)),
      A = hero.A,
      step = (n, t, on) =>
        hero.wait(n, {
          on() {
            say = t;
            on && on();
            ui();
          },
        }),
      top = new T.Vector3(X, Y + 1.2, Z);
    spot.visible = true;
    const wrapped = hero.subRoll();
    wrapped.position.y = 0.05;
    wrapped.visible = false;
    spot.add(wrapped);
    const labels = [
      "Slicing the roll.",
      "Layering the cheese.",
      m.hot ? "Adding steak and peppers." : "Folding the deli slices.",
      ...(way
        ? [
            "Adding onions.",
            "Shredded lettuce.",
            "Tomatoes, oil, vinegar and spices.",
          ]
        : []),
      "Closing it up.",
    ];
    const stages = L.map((layer, i) =>
      hero.wait(i === L.length - 1 ? 1.65 : 0.96, {
        on() {
          say = labels[i];
          ui();
          layer.visible = true;
        },
        go(t) {
          const a = Math.max(0, 1 - 1.7 * t);
          layer.position.y = 0.08 * a * a;
          layer.rotation.z = 0.16 * a;
        },
      }),
    );

    hero.start(
      [
        hero.goTo(x, z, face),
        ...stages,
        step(0.72, "Wrapping it.", () => {
          L.forEach((q) => (q.visible = false));
          wrapped.visible = true;
        }),
        hero.wait(0.5, {
          on() {
            say = "Here you go. Enjoy!";
            ui();
            A.grab("R", hero.at(top), 8);
          },
          go() {
            A.reach.R.p.copy(hero.at(top));
            A.lean = 0.12;
          },
        }),
        hero.wait(0.1, {
          off() {
            spot.visible = false;
            spot.remove(wrapped);
            wrapped.position.y = 0;
            hero.carry(wrapped);
          },
        }),
        hero.wait(0.9, {
          on() {
            A.grab("R", new T.Vector3(-0.1, 1.2, 0.36), 7);
            A.grab("L", new T.Vector3(0.12, 1.17, 0.36), 7);
            A.nod = 0.25;
            A.lean = 0;
          },
        }),
        hero.wait(0.5, {
          on() {
            A.nod = 0;
            A.grab("R", new T.Vector3(-0.12, 1.34, 0.12), 7);
          },
          off() {
            hero.carry(null);
            hero.packOn();
            addFood({
              ...W.bag.item(id),
              name: m.s + (way ? " · Mike’s Way" : " · Plain"),
              img: PIC,
              note: (way ? "Mike’s Way, " : "") + "from Jersey Mike’s",
            });
            if (side) {
              addFood({ ...W.bag.item(2), name: "Lay’s Classic", img: PIC2 });
              addFood({
                ...W.bag.item(24),
                name: "Coca-Cola Original Taste",
                img: PIC2,
              });
            }
            making = false;
            pick = null;
            side = false;
            say = "It is in your backpack. Hungry for another?";
            ui();
          },
        }),
      ],
      () => {
        const [c, d] = hero.world(r, U + 0.18, -3.93);
        return [new T.Vector3(c, Y + 1.327, d), new T.Vector3(X, Y + 1.178, Z)];
      },
    );
  };
  return {
    hide() {
      near = making = false;
      box.hidden = true;
      key = "";
      spot.visible = false;
    },
    get near() {
      return near;
    },
    order(i) {
      pick = i;
      order();
    },
    step() {
      const n =
        Math.hypot(p.x - W.deli[0], p.z - W.deli[1]) < 3.1 &&
        !!hero.room(p.x, p.z);
      if (n !== near) {
        near = n;
        if (!making) {
          say = "";
          pick = null;
        }
      }
      ui();
    },
  };
}
const PIC2 =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M7 12h18l-1 30H8z" fill="#2f6fc1"/><path d="M7 12h18v5H7z" fill="#f3d04a"/><path d="M29 18h13l-2 24h-9z" fill="#f2f2ee"/><path d="M28 15h15v4H28z" fill="#c9d3da"/><path d="M36 15l2-9" stroke="#d2432f" stroke-width="2"/></svg>',
  );
