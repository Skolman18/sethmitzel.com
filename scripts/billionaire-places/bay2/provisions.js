import { handView } from "./hand.js";
import { foodInfo } from "./packaging.js";
import { stash, refresh } from "../stash.js";
// The open package is always the first in its stack. Unopened duplicates retain full portions.
export function createBag() {
  const bar = document.getElementById("wbar");
  const make = (id, text) => {
    const b = document.createElement("button");
    b.id = id;
    b.textContent = text;
    b.hidden = true;
    bar.append(b);
    return b;
  };
  const use = make("use-item", "Open"),
    put = make("stow-item", "Stow");
  use.dataset.key = "R";
  put.dataset.key = "X";
  const style = document.createElement("style");
  style.textContent = `#wbar #use-item,.sti .hold-unit{background:#ffcb36;color:#092958}.sti .hold-unit{grid-column:2;justify-self:start;border:0;cursor:pointer;font-weight:bold;padding:9px 18px;border-radius:9px;margin-top:7px}#wbar button[hidden],#held-food[hidden]{display:none!important}#held-food{max-width:none!important}body.holding #wview,body.holding #wpace,body.holding #wtip{display:none!important}`;
  document.head.append(style);
  let current = null,
    hand,
    action = null,
    clock = 0,
    blocked = false;
  function update() {
    document.body.classList.toggle("holding", !!current);
    use.hidden = put.hidden = !current;
    use.disabled = put.disabled = !!action;
    if(current && foodInfo(current.id).tin){
      use.textContent=current.open?"Use pouch · "+current.left:"Open tin";
    }else if (current)
      use.textContent = current.open
        ? (foodInfo(current.id).pizza ? "Eat slice" : foodInfo(current.id).drink ? "Drink" : "Eat") + " · " + current.left
        : current.id < 0
          ? foodInfo(current.id).pizza?"Open pizza box":(foodInfo(current.id).coffee||foodInfo(current.id).ice)?"Remove lid":(foodInfo(current.id).meal?"Unwrap meal":"Unwrap sub")
          : "Open " + (foodInfo(current.id).drink ? "drink" : "snack");
  }
  function stow() {
    current = null;
    action = null;
    hand?.hide();
    update();
  }
  function hold(u) {
    if (action || blocked) return false;
    current = u;
    hand ??= handView();
    hand.show(u);
    update();
    return true;
  }
  put.onclick = stow;
  use.onclick = () => {
    if (current && !action) {
      action = { open: !current.open, start: performance.now() };
      update();
    }
  };
  function finish() {
    const u = current;
    stow();
    u.open = false;
    u.left = foodInfo(u.id).portions || (foodInfo(u.id).drink ? 4 : 3);
    if (--u.remaining === 0) {
      u.remaining = u.pack;
      if (--u.n === 0)
        for (const list of [stash.food, stash.left])
          if (list.includes(u)) list.splice(list.indexOf(u), 1);
    }
    refresh();
  }
  return {
    stow,
    get holding() {
      return !!current;
    },
    item(id) {
      const info = foodInfo(id);
      if (!info) return {};
      const pack = info.count || 1;
      return {
        id,
        hold,
        pack,
        remaining: pack,
        left: info.portions || (info.drink ? 4 : 3),
        open: false,
        progress: (u) =>
          (pack > 1 ? u.remaining + " in pack · " : "") +
          (u.open
            ? u.left + (info.pizza?" slices":info.tin ? " pouches" : info.drink ? " sips" : " bites") + " left"
            : "Unopened"),
      };
    },
    tick(dt, boat, busy) {
      blocked = !!busy;
      if (blocked && current) stow();
      if (!current) return;
      clock += Math.min(dt, 0.12);
      let lift = 0,
        opening = 0;
      if (action) {
        const t = Math.min(
            1,
            (performance.now() - action.start) / (action.open ? 690 : 1160),
          ),
          a = Math.sin(t * Math.PI) ** 2;
        if (action.open) {
          opening = a;
          if (t > 0.42 && !current.open) {
            current.open = true;
            hand.show(current);
          }
        } else lift = a;
        if (t === 1) {
          if (!action.open && --current.left === 0) {
            finish();
            return;
          }
          if (!action.open && (current.id < 0 || foodInfo(current.id).tin)) hand.show(current);
          action = null;
          update();
          refresh();
        }
      }
      hand.draw(clock, boat, lift, opening);
    },
  };
}
