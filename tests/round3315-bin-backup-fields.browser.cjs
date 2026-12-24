// The Recently removed bin rode the backup as id and title only, so after a device move a
// video restored from the bin lost the favourite's "why" note and the Watch later date it
// was parked with, even though both lists carry those fields. Both directions must keep them.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = [
    { list: 'favs', at: Date.now() - 1000, item: { id: 'abcdefghijk', title: 'Parked fav', why: 'great talk' } },
    { list: 'later', at: Date.now() - 2000, item: { id: 'lmnopqrstuv', title: 'Parked later', ts: 1700000000000, due: '2026-12-20' } }
  ];
  await p.evaluate(s => { localStorage.setItem('vp-bin.v1', JSON.stringify(s)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, seed);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(data.bin.length, 2, 'both bin rows exported');
  const fav = data.bin.filter(b => b.item.id === 'abcdefghijk')[0], later = data.bin.filter(b => b.item.id === 'lmnopqrstuv')[0];
  assert.equal(fav.item.why, 'great talk', 'the favourite note rode the backup');
  assert.equal(later.item.due, '2026-12-20', 'the Watch later date rode the backup');
  // A new device: the backup's bin section goes in through the same merge the import calls,
  // then the favourite is restored from the bin.
  await p.evaluate(() => localStorage.removeItem('vp-bin.v1'));
  await boot();
  const merged = await p.evaluate(b => window.__vpBinMerge(b), data.bin);
  assert.equal(merged, 2, 'both bin rows merged');
  const bin = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-bin.v1') || '[]'));
  const back = bin.filter(b => b.item.id === 'abcdefghijk')[0] || {};
  assert.equal((back.item || {}).why, 'great talk', 'the imported bin row kept the note');
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.locator('#binBtn').click();
  await p.locator('#binList .bin-row').filter({ hasText: 'Parked fav' }).locator('button').first().click();
  const favs = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).favs);
  assert.equal(favs[0].id, 'abcdefghijk', 'the video came back to favourites');
  assert.equal(favs[0].why, 'great talk', 'the note came back with it');
  assert.deepEqual(errors, []);
  console.log('PASS a video restored from the bin keeps its note and its Watch later date');
}).catch(e => { console.error(e); process.exitCode = 1; });
