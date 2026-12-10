// node book-club/tests/run-tests.mjs — runs every unit-test file and prints a summary.
import { results, done } from './harness.mjs';
const files = ['./test-scheduler.mjs', './test-grade.mjs', './test-sources.mjs', './test-plan.mjs', './test-ocr.mjs', './test-cache.mjs', './test-edge.mjs'];
for (const f of files) {
  try { await import(f); }
  catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && e.message.includes(f.slice(2))) { results.skip++; results.skipped.push(`${f} (file not present)`); } else { results.fail++; results.failures.push(`${f}: ${e.stack}`); } }
}
await done();
const total = results.pass + results.fail + results.skip;
console.log(`\n${total} tests: ${results.pass} passed, ${results.fail} failed, ${results.skip} skipped`);
if (results.failures.length) console.log('Failures:\n  ' + results.failures.join('\n  '));
if (results.skipped.length) console.log('Skipped:\n  ' + results.skipped.join('\n  '));
process.exit(results.fail ? 1 : 0);
