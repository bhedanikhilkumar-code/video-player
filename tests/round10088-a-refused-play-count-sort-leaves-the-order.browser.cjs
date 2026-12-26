// Run: node tests/round10088-a-refused-play-count-sort-leaves-the-order.browser.cjs
// Round 10088: the Sort by most played chip (round 10086's neighbour) rewrites pl.items from its snapshot and only speaks
// when the write lands. On a refusal the new order stayed in memory, so the card's cover mosaic showed an order the store
// did not hold. The refusal is injected on the playlists key: a sort needs no new room, so filling the device cannot
// refuse it (round 10087's harness rule). The stats seed needs total to be a number or the app ignores the store entirely.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc';
  await p.evaluate(ids => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [
      { id: ids[0], title: 'Few' }, { id: ids[1], title: 'Most' }, { id: ids[2], title: 'Some' }] }]));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 9, plays: 9, videos: {
      [ids[0]]: { plays: 1 }, [ids[1]]: { plays: 5 }, [ids[2]]: { plays: 3 } } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  }, [A, B, C]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10088) window.__setItem10088 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10088.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10088) Storage.prototype.setItem = window.__setItem10088; });
  const storedOrder = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0].items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  const coverOrder = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.pl-cover img')).map(x => {
    const m = (x.getAttribute('src') || '').match(/([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; }));
  const click = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /^Sort by most played:/.test(x.getAttribute('aria-label') || ''))[0];
    if (!b) return 'no chip'; b.click(); return 'clicked';
  });
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());

  const before = await coverOrder();
  assert.deepEqual(before, [A, B, C], 'the card starts in the seeded order: ' + JSON.stringify(before));
  await refuseWrites();
  assert.equal(await click(), 'clicked', 'the Sort by most played chip is there');
  await p.waitForTimeout(500);
  assert.deepEqual(await coverOrder(), before, 'a refused play-count sort leaves the order the card shows: ' + JSON.stringify(await coverOrder()));
  assert.deepEqual(await storedOrder(), [A, B, C], 'and the store still holds the old order');
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await coverOrder(), before, 'the card after the refusal matches what a reload shows');

  await allowWrites();
  assert.equal(await click(), 'clicked', 'the same chip with room');
  await p.waitForTimeout(500);
  assert.deepEqual((await storedOrder())[0], B, 'the most played video comes first: ' + JSON.stringify(await storedOrder()));
  assert.deepEqual((await coverOrder())[0], B, 'and the card shows it: ' + JSON.stringify(await coverOrder()));

  assert.deepEqual(errors, []);
  console.log('PASS a refused play-count sort leaves the order as it was, and a sort that lands still sorts');
}).catch(e => { console.error(e); process.exitCode = 1; });
