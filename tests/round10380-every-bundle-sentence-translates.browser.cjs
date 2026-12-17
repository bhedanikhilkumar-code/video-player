/* Round 10380 (w2): the same sweep as 10360, over the app bundles instead of the inline scripts.

   Round 10360 swept the sentences index.html's own inline scripts say - 269 of them - and found the page clean after
   10350 fixed the one that was not. The bundles carry far more: every literal T("...") and T0("...") call in the five
   app-*.js files index.html loads.

   Measured before this guard was written, so the cost is a number rather than a guess: 4,066 literal keys, one pass in
   Hindi at 320 ms and one in Gujarati at 1,339 ms, on a page that is already booted. That is a full check, not a sample.

   What comes back in English is four keys, and all four are allowed by name because none of them is a sentence:
   "YouTube" (a brand), "<1%" (a number format), "..." (punctuation) and "BPM" (a unit). Everything else answers in both
   languages.

   The detector proves itself first, the way 10370 taught: a sentence no row can carry is injected into the scanned set
   and must come back in English in both languages before the guard reports on the real keys.

   What this guard cannot see: a sentence built at runtime from pieces, which has no literal to scan. Round 9703's count
   is the method for those, and the two checks answer different questions. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  // The bundles by the names index.html loads, not by a glob: a stale copy from an earlier run answers a glob.
  const names = [...new Set([...html.matchAll(/"(app-\d\.[0-9a-f]{10}\.js)"/g)].map(m => m[1]))];
  assert.ok(names.length >= 5, 'index.html names its bundles, got ' + names.length);
  const keys = new Set();
  for (const n of names) {
    const s = fs.readFileSync(path.join(root, n), 'utf8');
    let m;
    const re = /\bT0?\(\s*"((?:[^"\\]|\\.){3,300})"\s*\)/g;
    while ((m = re.exec(s))) keys.add(JSON.parse('"' + m[1] + '"'));
  }
  assert.ok(keys.size > 3000, 'the scan found the bundles, got ' + keys.size + ' keys');
  const allowed = new Set(['YouTube', '<1%', '...', 'BPM']);
  const sentinel = 'w2 sentinel - no row carries this sentence';
  const answer = {};
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    answer[lg] = await p.evaluate(ks => ks.map(k => [k, window.T(k)]), [...keys, sentinel]);
    const sent = answer[lg][answer[lg].length - 1];
    assert.equal(sent[1], sentinel, 'the detector sees a sentence with no row in ' + lg + ' - without this the green below proves nothing');
  }
  const missing = [];
  for (let i = 0; i < answer.hi.length; i++) {
    const k = answer.hi[i][0];
    if (allowed.has(k) || k === sentinel) continue;
    if (answer.hi[i][1] === k) missing.push('hi: ' + k.slice(0, 80));
    if (answer.gu[i][1] === k) missing.push('gu: ' + k.slice(0, 80));
  }
  assert.deepEqual(missing, [], 'every sentence a bundle says has its rows');
  assert.deepEqual(errors, []);
  console.log('PASS all ' + keys.size + ' bundle sentences answer in Hindi and Gujarati');
});
