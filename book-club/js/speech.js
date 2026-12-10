// Speech-to-text with the browser's built-in recognizer (Safari on iPhone, Chrome, Edge).
// Only the transcript is kept; no audio is recorded or uploaded by Book Club.

export const speechSupported = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

export function listen({ onText, onEnd, onError }) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) { onError?.(new Error('Voice input is not available in this browser. You can type instead.')); return null; }
  const rec = new R();
  rec.lang = navigator.language || 'en-US';
  rec.continuous = true; rec.interimResults = true;
  let finalText = '', stopped = false;
  rec.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += (finalText && !/\s$/.test(finalText) ? ' ' : '') + t.trim();
      else interim += t;
    }
    onText?.(finalText, interim);
  };
  rec.onerror = e => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    onError?.(new Error(e.error === 'not-allowed' ? 'Microphone permission was denied. Allow it in your browser settings, or type instead.' : 'Voice input stopped: ' + e.error));
  };
  // Some browsers stop after a pause; keep listening until the learner presses Stop.
  rec.onend = () => { if (!stopped) { try { rec.start(); } catch { onEnd?.(finalText); } } else onEnd?.(finalText); };
  rec.start();
  return { stop() { stopped = true; try { rec.stop(); } catch { /* already stopped */ } } };
}
