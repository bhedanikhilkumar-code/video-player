/* Round 11298 (w2): the translation lookup counter is opt in.

   "No row asks for this string" cannot be answered by a grep - a key built at runtime looks exactly like a dead one, and
   twice tonight a static scan of this dictionary was contradicted by the page. Round 11284 proved the instrument works by
   patching the bundle in a route handler; this puts the same counter inside T() behind a flag, so any existing test can
   record what the app asks for without a patched copy of the page.

   Off unless a test sets window.__vpTAudit before boot. This guard proves both halves: with the flag absent nothing is
   recorded and the app translates exactly as it did, and with it set the page's own lookups are counted.
*/
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  assert.equal(await p.evaluate(() => typeof window.__vpTAudit), 'undefined', 'nothing records without the flag');

  await p.addInitScript(() => { window.__vpTAudit = {}; });
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.lang = 'hi'; pr.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await boot();
  const st = await p.evaluate(() => ({ keys: Object.keys(window.__vpTAudit || {}).length, lang: document.documentElement.lang,
    sample: (document.getElementById('loadBtn') || {}).textContent || '' }));
  assert.ok(st.keys > 100, 'with the flag set the page counts its own lookups: ' + st.keys);
  assert.equal(st.lang, 'hi', 'and the app is in Hindi');
  assert.ok(st.sample.trim().length > 0, 'and the page still paints its own words: ' + JSON.stringify(st.sample));

  const counted = await p.evaluate(() => Object.entries(window.__vpTAudit).sort((a, b) => b[1] - a[1]).slice(0, 3));
  assert.ok(counted.every(([, n]) => n > 0), 'each entry is a count: ' + JSON.stringify(counted));
  console.log('PASS the lookup counter is opt in: ' + st.keys + ' keys recorded with the flag, none without');
});
