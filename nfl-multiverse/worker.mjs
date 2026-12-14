import { advance } from "./engine.mjs";
self.onmessage = ({ data: { state, to } }) => {
  try {
    self.postMessage({
      state: advance(state, to, (week) => self.postMessage({ week })),
    });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
