import { advance } from "./engine.mjs";
import { offseason, archive, simulateYears } from "./offseason.mjs";
self.onmessage = async ({ data: { state: d, to, years, action, player } }) => {
  try {
    if (years)
      await simulateYears(d, years, (year, week, i, stage) =>
        self.postMessage({ year, week, stage, i, years }),
      );
    else if (action) {
      await archive(d);
      do {
        self.postMessage({
          year: d.year + 1,
          week: 0,
          stage: d.off?.phase || "Coaching carousel",
        });
        offseason(d, { limit: action === "pick" ? 1 : Infinity, player });
      } while (action === "finish" && d.off);
    } else {
      advance(d, to, (week) => self.postMessage({ year: d.year, week }));
      if (d.current === 22) await archive(d);
    }
    self.postMessage({
      state: d,
      route: action
        ? d.off
          ? d.off.phase === "Draft"
            ? "offseason/draft"
            : "offseason"
          : "home"
        : years
          ? "home"
          : null,
    });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
