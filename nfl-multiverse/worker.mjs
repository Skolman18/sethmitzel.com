import { record, replay } from "./timeline.mjs";
self.onmessage = async ({ data: { state, restore, until, ...step } }) => {
  try {
    const tick = (year, week, i, stage, years) =>
      self.postMessage({ year, week, i, stage, years });
    if (restore) await replay(state, restore, until, tick);
    else await record(state, step, tick);
    self.postMessage({
      state,
      route: restore
        ? "home"
        : step.edit
          ? "events"
          : step.action
            ? state.off
              ? state.off.phase === "Draft"
                ? "offseason/draft"
                : "offseason"
              : "home"
            : step.years
              ? "home"
              : null,
    });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
