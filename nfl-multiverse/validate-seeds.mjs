// Independent offline check with nflseedR's official WebAssembly release.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { standings } from "./standings.mjs";
const dir = resolve(process.argv[2]);
const { createClinchingEngine } = await import(dir + "/nflseedr-clinching.js");
const verifier = await createClinchingEngine({
  wasmBinary: readFileSync(dir + "/clinching.wasm"),
});
const rows = readFileSync(process.argv[3], "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1);
for (let season = 2021; season <= 2025; season++) {
  const games = [];
  for (const row of rows) {
    const [, year, type, w, , , , away, as, home, hs] = row.split(",");
    if (+year !== season || type !== "REG" || !as || !hs) continue;
    games.push({
      box: { [away]: { total: {} }, [home]: { total: {} } },
      week: +w,
      home,
      away,
      hs: +hs,
      as: +as,
    });
  }
  assert.equal(games.length, season === 2022 ? 271 : 272);
  const { seeds } = standings(games);
  const { status } = verifier.clinchingStatus({
    games: games.map((g) => ({
      season,
      game_type: "REG",
      week: g.week,
      away_team: g.away,
      home_team: g.home,
      result: g.hs - g.as,
    })),
    seed: 123,
  });
  for (const conf of ["AFC", "NFC"]) {
    const order = status
      .filter((r) => r.conf === conf)
      .sort((a, b) => a.conf_rank - b.conf_rank)
      .slice(0, 7)
      .map((r) => r.team);
    console.log(season, conf, order.join(" "));
    assert.deepEqual(seeds[conf], order);
  }
}
