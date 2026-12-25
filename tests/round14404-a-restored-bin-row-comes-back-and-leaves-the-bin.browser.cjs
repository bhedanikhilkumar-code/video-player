// Round 14404 (w11): Restore puts the row back in its list, takes it out of the bin, and says so.
//
// The bin is the one place a person goes after they regret a removal, so its two halves have to agree: the row is in the
// list again, the bin no longer holds it, and the sentence says "Restored". A restore that speaks while the store keeps
// the row in both places (or in neither) is the exact lie this lane exists to catch. The guard reads the two stores and
// the sentence, then reloads to prove the row is really back on the device and not only on the card.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify([
      { list: 'favs', at: Date.now() - 3600000, item: { id: 'vid40000001', title: 'Binned favourite' } }
    ]));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(600);
  const state = () => p.evaluate(() => {
    const L = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const B = JSON.parse(localStorage.getItem('vp-bin.v1') || '[]');
    const t = document.querySelector('#vpToast');
    return {
      favs: (L.favs || []).map((x) => x.id),
      bin: Array.isArray(B) ? B.length : -1,
      said: t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : ''
    };
  });
  const start = await state();
  assert.deepEqual(start.favs, [], 'the profile starts with no favourites');
  assert.equal(start.bin, 1, 'the profile starts with one row in the bin');
  await p.click('#binBtn', { force: true });
  await p.waitForTimeout(400);
  const chip = await p.$('#binList .bin-row button');
  assert.ok(chip, 'the bin row carries its Restore chip');
  await chip.click();
  await p.waitForTimeout(800);
  const done = await state();
  assert.deepEqual(done.favs, ['vid40000001'], 'the restored row is back in Favourites');
  assert.equal(done.bin, 0, 'the bin no longer holds the row it restored');
  assert.ok(/Restored/i.test(done.said), 'the app says it restored the row, got: ' + JSON.stringify(done.said));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(600);
  const after = await state();
  assert.deepEqual(after.favs, ['vid40000001'], 'the restored row survives the reload');
  assert.equal(after.bin, 0, 'and the bin is still empty after the reload');
});
