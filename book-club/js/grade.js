// Answer checking that does not need AI: multiple choice, true/false, fill-in-the-blank,
// and rubric scoring (used both when you grade yourself and to total up the AI's rubric marks,
// so every written answer is scored against the same written rubric).

export function norm(s) {
  return String(s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[“”"'’`]/g, '').replace(/[^a-z0-9\s.-]/g, ' ').replace(/\b(the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim();
}

export function editDistance(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

// Blank answers may list alternatives separated by "|" (e.g. "2.1|2.1 children").
export function checkBlank(response, answer) {
  const r = norm(response);
  if (!r) return 0;
  for (const alt of String(answer).split('|')) {
    const a = norm(alt);
    if (!a) continue;
    if (r === a) return 1;
    const tol = a.length <= 4 ? 0 : a.length <= 8 ? 1 : 2;   // small typos are fine, numbers must be exact
    if (!/\d/.test(a) && editDistance(r, a) <= tol) return 1;
  }
  return 0;
}

export function checkChoice(response, answer) {
  return norm(response) === norm(answer) ? 1 : 0;
}

export function checkTF(response, answer) {
  const t = v => ['true', 't', 'yes'].includes(norm(v)) ? 'true' : ['false', 'f', 'no'].includes(norm(v)) ? 'false' : '';
  const r = t(response);
  return r && r === t(answer) ? 1 : 0;
}

export function isAutoGraded(type) { return type === 'mc' || type === 'tf' || type === 'blank'; }

export function autoGrade(q, response) {
  if (q.type === 'mc') return checkChoice(response, q.answer);
  if (q.type === 'tf') return checkTF(response, q.answer);
  if (q.type === 'blank') return checkBlank(response, q.answer);
  return null;
}

// rubric: [{ point, weight }]; marks: { [index]: 'full' | 'partial' | 'none' }
export function rubricScore(rubric, marks) {
  const items = (rubric || []).map(r => typeof r === 'string' ? { point: r, weight: 1 } : r);
  const total = items.reduce((s, r) => s + (Number(r.weight) || 1), 0);
  if (!total) return 0;
  let got = 0;
  items.forEach((r, i) => {
    const m = marks?.[i];
    got += (Number(r.weight) || 1) * (m === 'full' ? 1 : m === 'partial' ? 0.5 : 0);
  });
  return Math.round((got / total) * 100) / 100;
}

export function verdict(score) {
  if (score >= 0.9) return { key: 'right', label: 'Correct' };
  if (score >= 0.5) return { key: 'partial', label: 'Partly correct' };
  return { key: 'wrong', label: 'Not yet' };
}
