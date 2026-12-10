import assert from 'node:assert/strict';
import { describe, test } from './harness.mjs';
import * as X from '../js/sources.js';

const pages = [
  { page_number: 32, verified: true, body: 'The replacement rate is near two point one children per woman.' },
  { page_number: 33, verified: false, body: 'Unchecked OCR text about immigra- tion policy.' },
  { page_number: 34, verified: true, body: 'Demographers dis- agree about what “decline” means.' },
];
const V = X.verifiedPages(pages), SC = X.scannedPages(pages);

describe('Page references');
test('parses single pages, lists and ranges', () => {
  assert.deepEqual(X.refPages('p. 32'), [32]); assert.deepEqual(X.refPages('pp. 32–34'), [32, 33, 34]); assert.deepEqual(X.refPages('32, 35'), [32, 35]);
});
test('rejects reversed and absurd ranges', () => { assert.deepEqual(X.refPages('pp. 40-32'), []); assert.deepEqual(X.refPages('pp. 1-900'), []); });
test('empty / missing → no source', () => { assert.equal(X.refStatus('', V), 'none'); assert.equal(X.refStatus(null, V), 'none'); });
test('confirmed scanned page → verified', () => assert.equal(X.refStatus('p. 32', V), 'verified'));
test('fabricated page number → unverified', () => assert.equal(X.refStatus('p. 999', V), 'unverified'));
test('page scanned but OCR not confirmed → unverified', () => assert.equal(X.refStatus('p. 33', V), 'unverified'));
test('range with one unconfirmed page → unverified', () => assert.equal(X.refStatus('pp. 32–34', V), 'unverified'));
test('text with no number → unverified (not silently "verified")', () => assert.equal(X.refStatus('chapter two', V), 'unverified'));
test('AI page refs are kept only if those pages were supplied', () => {
  assert.equal(X.keepRefIfScanned('p. 32', SC), 'p. 32'); assert.equal(X.keepRefIfScanned('p. 777', SC), ''); assert.equal(X.keepRefIfScanned('pp. 32-36', SC), '');
});
test('a page from another book never verifies (sets are per book)', () => {
  const other = X.verifiedPages([{ page_number: 32, verified: true, body: 'x' }]);
  assert.equal(X.refStatus('p. 32', new Set()), 'unverified'); assert.equal(X.refStatus('p. 32', other), 'verified');
});
test('pages with no text never count', () => assert.equal(X.verifiedPages([{ page_number: 5, verified: true, body: '' }]).has(5), false));

describe('Quotations');
test('exact quote on the cited page verifies', () => assert.ok(X.verifyQuote('replacement rate is near two point one', 'p. 32', pages)));
test('curly quotes, case and line-break hyphens are normalised', () => assert.ok(X.verifyQuote('Demographers disagree about what "decline" means', 'p. 34', pages)));
test('invented quote fails', () => assert.ok(!X.verifyQuote('birth rates are collapsing everywhere', 'p. 32', pages)));
test('real quote on the wrong page fails', () => assert.ok(!X.verifyQuote('replacement rate is near two point one', 'p. 34', pages)));
test('quote from an unconfirmed page fails', () => assert.ok(!X.verifyQuote('Unchecked OCR text', 'p. 33', pages)));
test('paraphrase is not accepted as a quote', () => assert.ok(!X.verifyQuote('the replacement rate is about 2.1', 'p. 32', pages)));
test('too-short fragments are not treated as quotes', () => assert.ok(!X.verifyQuote('the', 'p. 32', pages)));

describe('Citations inside tutor replies');
test('marks each (p. N) as verified or not', () => {
  const parts = X.annotateCitations('He argues X (p. 32) and Y (p. 410). Also (pp. 32–34).', V);
  const cites = parts.filter(p => p.cite);
  assert.deepEqual(cites.map(c => c.status), ['verified', 'unverified', 'unverified']);
  assert.equal(parts.map(p => p.text || p.cite).join(''), 'He argues X (p. 32) and Y (p. 410). Also (pp. 32–34).');
});

describe('Links and research sources');
test('only http(s) URLs survive', () => {
  assert.equal(X.safeUrl('javascript:alert(1)'), null); assert.equal(X.safeUrl('data:text/html,x'), null);
  assert.equal(X.safeUrl('not a url'), null); assert.equal(X.safeUrl('https://www.federalreserve.gov/x'), 'https://www.federalreserve.gov/x');
});
test('a source is verified only if web search actually returned it', () => {
  const s = X.checkSources([{ title: 'Fed', url: 'https://www.federalreserve.gov/aboutthefed.htm' }, { title: 'Made up', url: 'https://example.com/fake' }, { title: 'Bad', url: 'javascript:x' }],
    [{ url: 'https://www.federalreserve.gov/aboutthefed.htm' }]);
  assert.deepEqual(s.map(x => x.status), ['verified', 'unverified']);
});
test('no web search → nothing is verified', () => assert.ok(X.checkSources([{ url: 'https://a.gov' }], []).every(s => s.status !== 'verified')));
