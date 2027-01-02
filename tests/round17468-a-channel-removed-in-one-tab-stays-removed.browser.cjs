// Round 17468 (w3-storage): a channel removed in one tab stays removed when this tab removes another.
// Measured on the tip: two channels saved; the other tab's removal is written into the store (no storage event reaches this
// tab, so its copy is stale); this tab then removes the other channel - the store ended holding the channel the other tab
// had removed, and the chips drew it again. The remove re-reads the store now and applies only its own removal.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const SEED = [{ n: 'Mine one', u: '' }, { n: 'Mine two', u: '' }];
  const seed = async () => {
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-chans.v1', JSON.stringify(s));
    }, SEED);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(700);
  };
  const chips = () => p.evaluate(() => Array.from(document.querySelectorAll('[aria-label^="Remove channel"]')).map((b) => (b.getAttribute('aria-label') || '').replace('Remove channel: ', '')));
  const removeChip = async (name) => {
    const ok = await p.evaluate((n) => {
      const b = Array.from(document.querySelectorAll('[aria-label^="Remove channel"]')).find((x) => (x.getAttribute('aria-label') || '').indexOf(n) >= 0);
      if (!b) return false;
      b.click();
      return true;
    }, name);
    assert.ok(ok, 'the remove chip for ' + name + ' was on screen to press');
    await p.waitForTimeout(400);
  };
  const store = async () => JSON.parse(await p.evaluate(() => localStorage.getItem('vp-chans.v1') || '[]')).map((c) => c && c.n);

  // Control: a single-tab remove takes that channel and keeps the other.
  await seed();
  await removeChip('Mine one');
  assert.deepEqual(await store(), ['Mine two'], 'a single-tab remove takes its channel and keeps the other: ' + JSON.stringify(await store()));
  assert.deepEqual(await chips(), ['Mine two'], 'and the row draws what the store holds: ' + JSON.stringify(await chips()));

  // The other tab's removal is already in the store; this tab's copy is stale.
  await seed();
  await p.evaluate(() => localStorage.setItem('vp-chans.v1', JSON.stringify([{ n: 'Mine two', u: '' }])));
  await removeChip('Mine two');
  const left = await store();
  assert.deepEqual(left, [], 'neither tab\'s removed channel comes back: ' + JSON.stringify(left));
  assert.deepEqual(await chips(), [], 'and no chip draws a channel the store does not hold: ' + JSON.stringify(await chips()));
  assert.deepEqual(errors, []);
  console.log('PASS a channel removed in one tab stays removed');
}).catch((e) => { console.error(e); process.exitCode = 1; });
