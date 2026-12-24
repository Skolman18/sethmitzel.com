import { correctWeek } from "./box-edit.mjs";
import { advance } from "./engine.mjs";
import { archive, offseason } from "./offseason.mjs";
import { install } from "./bridge.mjs";
import { note } from "./finance.mjs";
import { addEdit, staff } from "./control.mjs";
import { buildBoard } from "./draft.mjs";

export function createUniverse(d, name, description = "", parent = null) {
  d.universe = {
    uid: crypto.randomUUID(),
    name,
    description,
    parent,
    seed: d.seed,
    source: d.source,
    asOf: d.asOf,
    week: d.week,
    start: d.year,
    commands: [],
    redo: [],
    version: 4,
    model: 13,
  };
  return d;
}
export function fork(d, name, description) {
  return {
    ...d.universe,
    uid: crypto.randomUUID(),
    parent: d.universe.uid,
    name,
    description,
    redo: [],
    cloud: null,
  };
}
export const isEdit = (c) =>
  !!(c.edit || c.player || c.staffImport || c.forecast || c.board || c.box);
export function modify(u, op, i, edit) {
  const copy = structuredClone(u);
  const { commands, redo } = copy;
  if (op === "undo") {
    const at = commands.findLastIndex((c) => isEdit(c) && !c.skip);
    if (at < 0) throw Error("No edits left to undo.");
    commands[at].skip = true;
    redo.push(at);
  } else if (op === "redo") {
    const at = redo.pop();
    if (at == null) throw Error("No edits to redo.");
    delete commands[at].skip;
  } else {
    if (!commands[i]?.edit) throw Error("Select a lock.");
    if (op === "remove") commands.splice(i, 1);
    else commands[i].edit = edit;
    copy.redo = [];
  }
  return copy;
}
export async function execute(d, c, report = () => {}) {
  if (c.staffPathVersion === 13) d.staffPathVersion = 13;
  if (c.lateGameVersion === 12) d.lateGameVersion = 12;
  if (c.growthVersion === 11) d.growthVersion = 11;
  if (c.playbookVersion === 10) d.playbookVersion = 10;
  if (c.hiringVersion === 9) d.hiringVersion = 9;
  if (c.box || (c.skip && !c.player)) return;
  if (c.staffImport) return install(d, c.staffImport, staff, note);
  if (c.forecast) {
    d.forecast = structuredClone(c.forecast);
    return;
  }
  if (c.edit) {
    addEdit(d, c.edit);
    return;
  }
  if (c.board) {
    const year = d.off?.year ?? d.year + 1;
    d.boards[year] = c.board;
    if (c.ranked) d.rankedBoard = year;
    else if (d.rankedBoard === year) delete d.rankedBoard;
    if (d.off) d.off.board = buildBoard(d, d.league, year);
    return;
  }
  if (c.action) {
    if (d.current !== 22) throw Error("Finish the season first.");
    await archive(d);
    do {
      report(d.year + 1, 0, 0, d.off?.phase || "Coaching carousel");
      offseason(d, {
        limit: c.action === "pick" ? c.count || 1 : Infinity,
        player: c.skip ? undefined : c.player,
      });
    } while (c.action === "finish" && d.off);
  } else {
    advance(d, c.to, (w) => report(d.year, w));
    if (d.current === 22) await archive(d);
  }
}
export async function record(d, c, report) {
  if (c.edits) {
    // Each item has its own undo entry. The worker only publishes the
    // resulting state if every command in this submission succeeded.
    for (const edit of c.edits) await record(d, { edit }, report);
    return;
  }
  if (c.years) {
    if (!Number.isInteger(c.years) || c.years < 1 || c.years > 50)
      throw Error("Invalid season jump.");
    if (d.current < 22) await record(d, { to: 22 }, report);
    for (let i = 0; i < c.years; i++) {
      const tick = (y, w, j, s) => report(y, w, i, s, c.years);
      await record(d, { action: "finish" }, tick);
      await record(d, { to: 22 }, tick);
    }
    return;
  }
  const u = d.universe;
  const step = {
    ...c,
    hiringVersion: 9,
    playbookVersion: 10,
    growthVersion: 11,
    lateGameVersion: 12,
    staffPathVersion: 13,
    year: d.year,
    week: d.current,
    phase: d.off?.phase,
  };
  await execute(d, step, report);
  if (u) {
    if (isEdit(step)) u.redo = [];
    u.commands.push(step);
  }
}
export async function replay(d, u, until, report = () => {}) {
  if (
    u.version !== 4 ||
    !Array.isArray(u.commands) ||
    u.commands.length > 20000
  )
    throw Error("Unsupported timeline format.");
  d.seed = u.seed;
  d.current ??= d.week;
  const commands = [];
  d.universe = { ...u, commands, redo: until ? [] : u.redo };
  // Corrections take effect at the game itself, before voting, playoff seeding
  // and offseason decisions, even when recorded several years later.
  const applicable = (c) =>
    !until ||
    c.year < until.year ||
    (c.year === until.year && c.week <= until.week);
  d.revisions = u.commands
    .filter((c) => c.box && !c.skip && applicable(c.box))
    .map((c) => c.box);
  for (let w = 1; w <= d.current; w++) correctWeek(d, w);
  advance(d, d.current);
  for (const item of u.commands) {
    const step = { ...item };
    if (until) {
      if (
        d.year > until.year ||
        (d.year === until.year && (d.current > until.week || step.action))
      )
        break;
      if (d.year === until.year && step.to > until.week) {
        if (until.week > d.current) {
          step.to = until.week;
          await execute(d, step, report);
          commands.push(step);
        }
        break;
      }
    }
    await execute(d, step, report);
    commands.push(step);
  }
  if (until)
    for (const c of u.commands)
      if (c.box && applicable(c.box) && !commands.some((s) => s.box === c.box))
        commands.push(c);
  delete d.revisions;
  if (until && (d.year !== until.year || d.current !== until.week))
    throw Error("That week is outside the simulated timeline.");
  return d;
}
