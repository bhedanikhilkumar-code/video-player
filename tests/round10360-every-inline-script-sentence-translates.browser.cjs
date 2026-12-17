/* Round 10360 (w2): a sweep of the sentences index.html's own inline scripts say.

   Round 10350 found one sentence in an inline script with no Hindi or Gujarati row, and it was the second such sentence
   found there tonight - the language confirmation in Round 10130 was the first, though that one was a timing defect.
   Two in one page is a pattern, so this is the sweep: every literal T("...") and T0("...") call in the page's own
   inline scripts, asked of the app's own T() in a booted Hindi page and then a Gujarati one.

   The scan finds the keys; T() decides. That order matters - a scan of the page text against the table flagged sixteen
   keys in Round 10350 and fourteen of them had rows the scan could not see. Asking the app is what makes the answer
   evidence.

   Measured when this was written: 78 inline scripts, 269 literal keys, and exactly one that comes back in English -
   "...", which is punctuation rather than a sentence and is allowed here by name rather than by a rule that could hide
   a real one.

   What this test cannot see: a sentence built at runtime from pieces, which has no literal to scan, and a row whose
   Hindi is deliberately the same as its English (a brand name, say) - none of those exist in this page today, and one
   arriving would fail here and be added to the allowed list with its reason. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const keys = new Set();
  for (const s of scripts) {
    let m;
    const re = /\bT0?\(\s*"((?:[^"\\]|\\.){3,300})"\s*\)/g;
    while ((m = re.exec(s))) keys.add(JSON.parse('"' + m[1] + '"'));
  }
  assert.ok(keys.size > 200, 'the scan found the inline scripts, got ' + keys.size + ' keys');
  const allowed = new Set(['...']);
  // The detector proves itself before it reports: a sentence no row can carry must come back in English in both
  // languages. Without this, a table that answered everything would make this guard pass on a page of untranslated
  // sentences, and the guard's own green would be the thing to distrust.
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
    if (allowed.has(k) || k === sentinel) continue;  // the sentinel is asserted missing above, on purpose
    if (answer.hi[i][1] === k) missing.push('hi: ' + k.slice(0, 80));
    if (answer.gu[i][1] === k) missing.push('gu: ' + k.slice(0, 80));
  }
  assert.deepEqual(missing, [], 'every sentence an inline script says has its rows');
  assert.deepEqual(errors, []);
  console.log('PASS all ' + keys.size + ' inline-script sentences answer in Hindi and Gujarati');
});
