// Run: node tests/round10086-a-refused-sort-leaves-the-order-as-it-was.browser.cjs
// Round 10086: the playlist sort chips (By length here, Sort by most played beside it) rewrite pl.items from a snapshot
// and only speak when the write lands. On a refusal the new order stayed in memory, so the card's cover mosaic - the
// first four videos, in order - showed an order the store did not hold, and a reload put the old one back. The restore is
// exact because the chip already keeps the snapshot (snapPS / snap) it uses for Undo.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc';
  await p.evaluate(ids => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [
      { id: ids[0], title: 'Long' }, { id: ids[1], title: 'Short' }, { id: ids[2], title: 'Middle' }] }]));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ videos: { [ids[0]]: { plays: 1 }, [ids[1]]: { plays: 5 }, [ids[2]]: { plays: 3 } } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [
      { id: ids[0], title: 'Long', dur: 600 }, { id: ids[1], title: 'Short', dur: 60 }, { id: ids[2], title: 'Middle', dur: 300 }] }));
  }, [A, B, C]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // A sort writes the same number of bytes the store already held, so filling the device cannot refuse it - the browser
  // only refuses a write that needs new room. The refusal is therefore injected on the playlists key itself, which is
  // the same exception savePlaylists() catches: what is under test is the chip's take-back, not the quota mechanism.
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10086) window.__setItem10086 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10086.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10086) Storage.prototype.setItem = window.__setItem10086; });
  const unfill = () => allowWrites();
  const storedOrder = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0].items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  // the cover mosaic is the first four videos in order: its images carry the ids
  const coverOrder = () => p.evaluate(() => {
    const im = Array.prototype.slice.call(document.querySelectorAll('.pl-cover img'));
    return im.map(x => { const m = (x.getAttribute('src') || x.getAttribute('data-src') || '').match(/([A-Za-z0-9_-]{11})/); return m ? m[1] : (x.getAttribute('src') || ''); });
  });
  const clickByLength = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /^By length:/.test(x.getAttribute('aria-label') || ''))[0];
    if (!b) return 'no chip'; b.click(); return 'clicked';
  });
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());

  const before = await coverOrder();
  assert.deepEqual(before, [A, B, C], 'the card starts in the seeded order: ' + JSON.stringify(before));
  await refuseWrites();
  assert.equal(await clickByLength(), 'clicked', 'the By length chip is there');
  await p.waitForTimeout(500);
  const afterRefusal = await coverOrder();
  assert.deepEqual(afterRefusal, before, 'a refused sort leaves the order the card shows: ' + JSON.stringify(afterRefusal));
  assert.deepEqual(await storedOrder(), [A, B, C], 'and the store still holds the old order');
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await coverOrder(), afterRefusal, 'the card after the refusal matches what a reload shows');

  // the happy path: with room the same chip sorts, and the store holds the sorted order
  await unfill();
  assert.equal(await clickByLength(), 'clicked', 'the same chip with room');
  await p.waitForTimeout(500);
  assert.deepEqual(await storedOrder(), [B, C, A], 'shortest first is written: ' + JSON.stringify(await storedOrder()));
  assert.deepEqual(await coverOrder(), [B, C, A], 'and the card shows it: ' + JSON.stringify(await coverOrder()));

  assert.deepEqual(errors, []);
  console.log('PASS a refused sort leaves the order as it was, and a sort that lands still sorts');
}).catch(e => { console.error(e); process.exitCode = 1; });
