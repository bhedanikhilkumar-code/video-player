/* Round 10380 (w2): the same sweep as 10360, over the assembled page instead of the inline scripts alone.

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
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // Round 10440 (w2): this read index.html directly, which Round 9351 forbids - a test that reads the raw page measures
  // a page with no script in it the moment the extraction lands. It reads the assembled page through page-source.cjs
  // now, which is index.html with every script it loads inlined where the page loads it: the same text a browser
  // assembles, and a superset of the bundles this round was written for. The page's own inline scripts come with it, so
  // the subject is wider than the name says - every sentence the page says, inlined or bundled.
  const page = require('./page-source.cjs')();
  const keys = new Set();
  let m;
  const re = /\bT0?\(\s*"((?:[^"\\]|\\.){3,300})"\s*\)/g;
  while ((m = re.exec(page))) keys.add(JSON.parse('"' + m[1] + '"'));
  assert.ok(keys.size > 3000, 'the scan found the page, got ' + keys.size + ' keys');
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
  // round 10380 repaired by w17: keep the full key of every candidate, not the 80 characters the message shows.
  const missingHi = [];
  const missingGu = [];
  for (let i = 0; i < answer.hi.length; i++) {
    const k = answer.hi[i][0];
    if (allowed.has(k) || k === sentinel) continue;
    if (answer.hi[i][1] === k) missingHi.push(k);
    if (answer.gu[i][1] === k) missingGu.push(k);
  }
  // A single red from this guard was not a fact under load, so each language's candidates are asked again once the
  // language has settled and the page has repainted; only what still answers with the English key is called missing.
  const settle = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)))));
  const missing = [];
  if (missingGu.length) {
    await settle();
    for (const [k, v] of await p.evaluate(ks => ks.map(k => [k, window.T(k)]), missingGu)) {
      if (v === k) missing.push('gu: ' + k.slice(0, 80));
    }
  }
  if (missingHi.length) {
    // the button cycles en -> hi -> gu -> en, so from gu it takes two clicks to get back to hi
    for (let tries = 0; tries < 4; tries++) {
      if ((await p.evaluate(() => document.documentElement.lang)) === 'hi') break;
      await p.locator('#langBtn').click();
      await p.waitForFunction(() => document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 15000 });
    }
    assert.equal(await p.evaluate(() => document.documentElement.lang), 'hi', 'the page is back in Hindi for the re-ask');
    await settle();
    for (const [k, v] of await p.evaluate(ks => ks.map(k => [k, window.T(k)]), missingHi)) {
      if (v === k) missing.push('hi: ' + k.slice(0, 80));
    }
  }
  assert.deepEqual(missing, [], 'every sentence a bundle says has its rows');
  assert.deepEqual(errors, []);
  console.log('PASS all ' + keys.size + ' sentences the page says answer in Hindi and Gujarati');
});
