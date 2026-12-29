/* Round 10350 (w2): the offline-save sentence was English in every language.

   The first time the app shell is saved on a device, an inline script in index.html says "Saved for offline use. The app
   opens without internet; videos still need a connection." through T0 = window.T - so a Hindi or Gujarati page asks T()
   for a sentence that has no Hindi and no Gujarati row, and T() hands back the English.

   Measured in a Hindi page and a Gujarati page, asking the app's own T() for that exact sentence: it returned the
   English string in both. Every other sentence this round's scan flagged had its rows; this one and a bare "..." did
   not, and "..." is punctuation rather than a sentence.

   The sentence now has both rows, so what the inline script asks for is what the person reads.

   What this test can see: the app's own T() for that exact sentence, in both languages, in a page that has booted and
   switched language - which is the same call the inline script makes. What it cannot see: whether the toast itself
   fires on this device, which depends on a service worker and a once-per-device flag, and is why it asks T() rather
   than waiting for the toast. The wording is a translation this lane wrote, so it goes on the reader's list. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const key = 'Saved for offline use. The app opens without internet; videos still need a connection.';
  const seen = {};
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    const got = await p.evaluate(k => window.T(k), key);
    assert.notEqual(got, key, 'the offline-save sentence has a row in ' + lg + ', not the English back');
    assert.ok(got && got.trim().length > 10, 'the ' + lg + ' row is a sentence, got: ' + JSON.stringify(got));
    seen[lg] = got;
  }
  assert.notEqual(seen.hi, seen.gu, 'Hindi and Gujarati are not the same sentence');
  assert.deepEqual(errors, []);
  console.log('PASS the offline-save sentence answers in Hindi and Gujarati');
});
