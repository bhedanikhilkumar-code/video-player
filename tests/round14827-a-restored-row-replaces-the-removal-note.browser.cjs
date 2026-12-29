// Round 14827 (w5): a restored row left the removal's note standing.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'aaaaaaaaaaa', title: 'A' }, { id: 'bbbbbbbbbbb', title: 'B' }], later: [], hist: [], pls: [] })));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1400);
  const favs = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).map((x) => x.id));
  const toast = () => p.evaluate(() => { const t = document.querySelector('.vp-toast-text3391'); return t ? t.textContent.trim() : ''; });
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#favList button')).find((x) => /Remove/i.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(1200);
  assert.ok(/Removed from favourites/i.test(await toast()), 'the removal says what it did');
  assert.equal((await favs()).length, 1, 'and the row is out of the list');
  await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#binList button')).find((x) => /Restore/.test(x.getAttribute('aria-label') || x.textContent || '')); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const after = await toast();
  assert.equal((await favs()).length, 2, 'the row is back in the list');
  assert.ok(!/Removed from favourites/i.test(after), 'the removal note does not stand over a row that is back (' + JSON.stringify(after) + ')');
  assert.ok(/Restored/i.test(after), 'and the restore says what it did (' + JSON.stringify(after) + ')');
  const keep = await p.evaluate(() => sessionStorage.getItem('vp-undo-keep.v1'));
  assert.equal(keep, null, 'and the removal\'s undo offer is gone, because it has been taken');
  assert.deepEqual(errors, []);
  console.log('PASS a row restored from the bin replaces the removal note, and the removal offer is dropped');
});
