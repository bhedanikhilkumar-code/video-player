// Round 8240: the Recently removed bin holds 20, and the entry its trim pushes out was dropped in silence - while the
// same cap on the import side has reported its drops since round 7332. The test fills the bin to 20, removes one
// favourite, and requires two things: the Undo note for that removal is still standing (the message must not replace
// it), and the bin panel says the oldest entry went. Then it checks the bin holds the new entry and 19 old ones.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    var bin = [];
    for (var i = 0; i < 20; i++) bin.push({ list: 'favs', at: Date.now() - (i + 1) * 1000, item: { id: 'bin' + String(i).padStart(8, '0'), title: 'old ' + i } });
    localStorage.setItem('vp-bin.v1', JSON.stringify(bin));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'fav82400001', title: 'the favourite' }], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const filled = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-bin.v1') || '[]').length);
  assert.equal(filled, 20, 'the bin starts full: ' + filled);

  await p.locator('#favList li button', { hasText: 'Remove' }).first().click();
  await p.waitForTimeout(800);
  // the Undo note for the removal just made is not replaced by anything
  const toast = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.match(toast, /Removed from favourites/, 'the undo note still stands: ' + JSON.stringify(toast));
  // the bin panel says what its cap dropped
  await p.locator('#binBtn').click();
  await p.waitForTimeout(500);
  const panel = await p.evaluate(() => (document.getElementById('binPanel') || {}).textContent || '');
  assert.match(panel, /holds 20 - the oldest entry was dropped/, 'the panel says the oldest entry went: ' + JSON.stringify(panel.slice(0, 200)));

  const bin = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-bin.v1') || '[]').map(function (b) { return b && b.item && b.item.id; }));
  assert.equal(bin.length, 20, 'the bin still holds its 20: ' + bin.length);
  assert.equal(bin[0], 'fav82400001', 'the newest removal is at the front: ' + JSON.stringify(bin.slice(0, 3)));
  assert.ok(bin.indexOf('bin00000019') < 0, 'and the oldest entry is the one that went: ' + JSON.stringify(bin.slice(-3)));
  assert.deepEqual(errors, []);
  console.log('PASS the bin says when its 20-entry cap drops an entry');
}).catch(e => { console.error(e); process.exitCode = 1; });
