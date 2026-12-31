// Run: node tests/round7471-playlist-merge-refused.browser.cjs
// Round 7471: the overlapping-playlists card merged two playlists, called savePlaylists() without reading the
// result and then said "Merged playlists: X" in both the status line and the toast, so on a full device the
// playlists came back unmerged while the app had said otherwise. The merge stops at the write now and the
// storage note is the only thing said when it was refused.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'First', items: [{ id: 'fff00000001', title: 'a' }, { id: 'fff00000002', title: 'b' }, { id: 'fff00000003', title: 'c' }] },
      { name: 'Second', items: [{ id: 'fff00000001', title: 'a' }, { id: 'fff00000002', title: 'b' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const card = document.getElementById('overlapCard');
    if (!card) return { err: 'the overlapping-playlists card was not found' };
    const summary = card.querySelector('summary');
    if (summary) summary.click();
    await new Promise(function (r) { setTimeout(r, 300); });
    const merge = Array.prototype.slice.call(card.querySelectorAll('button')).filter(function (b) {
      return /^Merge into the bigger one/.test((b.textContent || '').trim());
    })[0];
    if (!merge) return { err: 'the merge chip was not found: ' + Array.prototype.slice.call(card.querySelectorAll('button')).map(function (b) { return (b.textContent || '').trim(); }).join(' | ') };
    merge.click();
    let ok = null;
    for (let i = 0; i < 40 && !ok; i++) {
      await new Promise(function (r) { setTimeout(r, 50); });
      const bg = document.getElementById('vpAskBg');
      if (bg) ok = Array.prototype.slice.call(bg.querySelectorAll('button')).filter(function (b) { return /^Merge into the bigger one/.test((b.textContent || '').trim()); })[0];
    }
    if (!ok) return { err: 'the confirm dialog did not open' };
    ok.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    const msg = (document.getElementById('ovMsg') || {}).textContent || '';
    return { seen: seen, msg: msg };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Merged playlists/.test(t); }),
    'a refused playlist write must not announce the merge; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(!/Merged playlists/.test(out.msg), 'the status line must not claim it either: ' + JSON.stringify(out.msg));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused playlist merge is not announced');
}).catch(e => { console.error(e); process.exitCode = 1; });
