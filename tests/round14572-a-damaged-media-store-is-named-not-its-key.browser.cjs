// Round 14572 (w3-storage): a damaged media store is named with the card's word, not with its key.
//
// The notice a damaged store gets is one sentence, built from STORE_WORDS9931 or, for a store with no word there, from
// the key with "vp-", ".v1" and the dashes taken out. The three media stores carry a round number inside their key, so
// a damaged collections store was announced as "Could not read your saved media collections349." - the number glued to
// the word, and in Hindi or Gujarati an English key in the middle of a translated sentence.
//
// Measured before writing this: the boot scan copies the raw bytes to vp-corrupt-<store>, drops the key and says the
// sentence; the toast read "Could not read your saved media collections349. Starting fresh, along with 1 other store."
// This drives the real boot scan with a damaged store and reads the sentence the person is actually shown.
const assert = require('node:assert/strict');

const KEYS = ['vp-media-collections349.v1', 'vp-media-progress347.v1'];
const BAD = '[{"url":"https://example.invalid/a.mp4"';
const WORD = { 'vp-media-collections349.v1': 'Media collections', 'vp-media-progress347.v1': 'Media positions' };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // the toast the notice raises is recorded before the page's own code replaces or wraps it
  await p.addInitScript(() => {
    window.__said14572 = [];
    ['toast', 'toastFail9064'].forEach((name) => {
      let f = null;
      Object.defineProperty(window, name, {
        configurable: true,
        get() { return f; },
        set(v) {
          f = function () {
            try { window.__said14572.push(String(arguments[0])); } catch (e) {}
            return v.apply(this, arguments);
          };
        }
      });
    });
  });
  await p.evaluate(({ keys, bad }) => { keys.forEach((k) => localStorage.setItem(k, bad)); }, { keys: KEYS, bad: BAD });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(2500);

  const said = await p.evaluate(() => window.__said14572 || []);
  const text = said.join(' ');
  assert.ok(text.length > 0, 'the damaged store raised a sentence: ' + JSON.stringify(said).slice(0, 200));

  // the raw bytes are kept before the key is dropped, which is the promise the sentence makes
  const kept = await p.evaluate((keys) => keys.map((k) => !!localStorage.getItem('vp-corrupt-' + k)), KEYS);
  assert.deepEqual(kept, [true, true], 'both damaged stores were copied before they were dropped: ' + JSON.stringify(kept));

  // the sentence names the store the way the storage card does, and never glues the round number onto the word
  const named = Object.keys(WORD).filter((k) => text.indexOf(WORD[k]) >= 0);
  assert.ok(named.length >= 1, 'the sentence names a store with its own word: ' + text.slice(0, 200));
  assert.ok(!/\d{2,}/.test(text.replace(/[^\x20-\x7e]/g, '')), 'no key number is glued into the sentence: ' + text.slice(0, 200));
  for (const k of Object.keys(WORD)) {
    const raw = k.replace(/^vp-/, '').replace(/\.v1$/, '').replace(/-/g, ' ');
    assert.ok(text.indexOf(raw) < 0, 'the sentence does not carry the raw key name "' + raw + '": ' + text.slice(0, 200));
  }

  assert.deepEqual(errors, []);
  console.log('PASS a damaged media store is named with the card\'s word, not with its key');
}).catch((e) => { console.error(e); process.exitCode = 1; });
