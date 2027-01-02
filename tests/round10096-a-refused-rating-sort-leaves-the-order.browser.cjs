// Run: node tests/round10096-a-refused-rating-sort-leaves-the-order.browser.cjs
// Round 10096: the By rating chip sorts a playlist from a snapshot and, on a refused write, only returned - so the card's
// cover mosaic showed an order the store did not hold. A sort needs no new room, so the refusal is injected on the
// playlists key (round 10087's rule). The snapshot the Undo uses is the exact restore.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb';
  await p.evaluate(ids => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [
      { id: ids[0], title: 'Low' }, { id: ids[1], title: 'High' }] }]));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ [ids[0]]: 2, [ids[1]]: 5 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  }, [A, B]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10096) window.__setItem10096 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10096.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10096) Storage.prototype.setItem = window.__setItem10096; });
  const storedOrder = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0].items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  const coverOrder = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.pl-cover img')).map(x => {
    const m = (x.getAttribute('src') || '').match(/([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; }));
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const click = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /^By rating:/.test(x.getAttribute('aria-label') || ''))[0];
    if (!b) return 'no chip'; b.click(); return 'clicked';
  });

  const before = await coverOrder();
  assert.deepEqual(before, [A, B], 'the card starts in the seeded order: ' + JSON.stringify(before));
  await refuseWrites();
  assert.equal(await click(), 'clicked', 'the By rating chip is there');
  await p.waitForTimeout(500);
  assert.deepEqual(await coverOrder(), before, 'a refused rating sort leaves the order the card shows: ' + JSON.stringify(await coverOrder()));
  assert.deepEqual(await storedOrder(), [A, B], 'and the store still holds the old order');
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await coverOrder(), before, 'the card after the refusal matches what a reload shows');

  await allowWrites();
  assert.equal(await click(), 'clicked', 'the same chip with room');
  await p.waitForTimeout(500);
  assert.deepEqual(await storedOrder(), [B, A], 'best rated first is written: ' + JSON.stringify(await storedOrder()));
  assert.deepEqual(await coverOrder(), [B, A], 'and the card shows it: ' + JSON.stringify(await coverOrder()));

  assert.deepEqual(errors, []);
  console.log('PASS a refused rating sort leaves the order as it was, and a sort that lands still sorts');
}).catch(e => { console.error(e); process.exitCode = 1; });
