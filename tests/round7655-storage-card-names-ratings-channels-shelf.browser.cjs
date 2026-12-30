// Run: node tests/round7655-storage-card-names-ratings-channels-shelf.browser.cjs
// Round 7655: five stores a real library builds up - star ratings, the saved channel list, per-channel
// volumes, the media shelf and the timestamped notes - were backed up and restored but had no name in the
// Storage check, so the biggest-items list called them "Other data (vp-...)".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    /* Round 10166: this fixture padded each store with raw 'x' characters AFTER the JSON to make it big, which is not
       JSON at all. The app now quarantines a store it cannot read - it copies the bytes to vp-corrupt-<key>.v1 and starts
       the store fresh - so two of the five stores vanished from the card and the corrupt copies took their places in the
       top five. The card was naming the five correctly all along; the padding was the fault. Each store is now made big
       with more real entries, which survives the load and keeps the names where the test looks for them. */
    const ids = n => Array.from({ length: n }, (_, i) => 'id' + String(i).padStart(9, '0'));
    const rate = {}; ids(900).forEach((id, i) => { rate[id] = (i % 5) + 1; });
    localStorage.setItem('vp-rate.v1', JSON.stringify(rate));
    localStorage.setItem('vp-chans.v1', JSON.stringify(ids(300).map((id, i) => ({ n: 'Channel ' + i, u: 'https://www.youtube.com/@c' + i }))));
    const vols = {}; ids(900).forEach((id, i) => { vols[id] = 40 + (i % 50); });
    localStorage.setItem('vp-chanvol.v1', JSON.stringify(vols));
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify(ids(300).map((id, i) => ({ id, t: 'Shelf item ' + i, k: 'audio' }))));
    const tnotes = {}; ids(300).forEach((id, i) => { tnotes[id] = [{ t: i * 5, x: 'note ' + i + ' '.repeat(40) }]; });
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify(tnotes));
  });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const card = await p.evaluate(() => (document.getElementById('storChkPanel') || {}).textContent || '');
  const names = ['Star ratings', 'Channel list', 'Channel volumes', 'Media shelf', 'Timestamped notes'];
  const keys = ['vp-rate.v1', 'vp-chans.v1', 'vp-chanvol.v1', 'vp-media-shelf346.v1', 'vp-tnotes306.v1'];
  for (const k of keys) assert.ok(!card.includes('(' + k + ')'), k + ' shows as a raw key; the card showed ' + JSON.stringify(card.slice(0, 400)));
  for (const n of names) assert.ok(card.includes(n), n + ' is named in the biggest items list; the card showed ' + JSON.stringify(card.slice(0, 400)));
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    for (const n of names) {
      const t = await p.evaluate(x => window.T(x), n);
      assert.notEqual(t, n, n + ' is translated in ' + lang);
      assert.match(t, re_, n + ' is in ' + lang + ': ' + t);
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS the storage check names ratings, channels, channel volumes, the media shelf and timestamped notes');
}).catch(e => { console.error(e); process.exitCode = 1; });
