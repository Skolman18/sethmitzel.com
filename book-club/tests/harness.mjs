// Tiny test harness. Tests (sync or async) run one after another, in order; run-tests.mjs awaits done().
export const results = { pass: 0, fail: 0, skip: 0, failures: [], skipped: [] };
let suite = '';
let chain = Promise.resolve();
export function describe(name) { chain = chain.then(() => { suite = name; console.log('\n' + name); }); }
export function test(name, fn) {
  chain = chain.then(async () => {
    try { await fn(); results.pass++; console.log('  ok   ' + name); }
    catch (e) { results.fail++; results.failures.push(`${suite} › ${name}: ${e.message}`); console.log('  FAIL ' + name + '\n       ' + e.message); }
  });
}
export function skip(name, reason) { chain = chain.then(() => { results.skip++; results.skipped.push(`${suite} › ${name} (${reason})`); console.log('  skip ' + name + ' — ' + reason); }); }
export const done = () => chain;
export const near = (a, b, eps = 1e-6) => { if (!(Math.abs(a - b) <= eps)) throw new Error(`expected ${b}, got ${a}`); };
