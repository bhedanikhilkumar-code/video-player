// Round 14491 (w11): the video of the day a person chose with "Another" is still there after a reload.
//
// The card says "One pick a day from your Favourites and Watch later, the same all day." The pick is (day + an offset)
// into the candidate list, and "Another" moved that offset in memory only - so a person who swapped the pick got a
// different video back on the next visit, with nothing saying the swap was gone. The card's own sentence is the promise
// this guard holds: whatever the card shows after "Another" is what it shows again when the page comes back.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      favs: [{ id: 'vid94000001', title: 'Pick one' }, { id: 'vid94000002', title: 'Pick two' }, { id: 'vid94000003', title: 'Pick three' }],
      later: [{ id: 'vid94000004', title: 'Pick four' }],
      hist: []
    }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(900);
  const title = () => p.evaluate(() => {
    const t = document.querySelector('#dpTitle');
    return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  const another = async () => {
    const ok = await p.evaluate(() => {
      const row = document.querySelector('#dpAct');
      if (!row) return false;
      const b = [...row.querySelectorAll('button')].find((x) => /another/i.test(x.textContent || ''));
      if (!b) return false;
      b.click();
      return true;
    });
    assert.ok(ok, 'the card offers Another while it has more than one candidate');
    await p.waitForTimeout(500);
  };
  const first = await title();
  assert.ok(first, 'the card names a pick');
  await another();
  await another();
  const chosen = await title();
  assert.ok(chosen && chosen !== first, 'Another moved the pick off the first one, got: ' + JSON.stringify({ first, chosen }));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(900);
  const after = await title();
  assert.equal(after, chosen,
    'the pick the person chose with Another is the one the card shows again, got: ' + JSON.stringify({ chosen, after }));
});
