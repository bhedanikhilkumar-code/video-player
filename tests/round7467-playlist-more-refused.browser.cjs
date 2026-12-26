// Run: node tests/round7467-playlist-more-refused.browser.cjs
// Round 7467: four more playlist chips - Make a copy, the row ✕ (Remove from the playlist), Saved as playlist
// and Remove from the playlists - called savePlaylists() without reading the result and then announced what
// they had done, so on a full device the playlist came back as it was while the app had said otherwise.
// All four stop at the write now; the storage note is the only thing said when it was refused.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Lesson', items: [
      { id: 'fff00000001', title: 'c' }, { id: 'fff00000002', title: 'a' }, { id: 'fff00000003', title: 'b' }
    ] }]));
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
    const chipsNow = function () { return Array.prototype.slice.call(document.querySelectorAll('#plList .pl-acts button')); };
    const more = chipsNow().filter(function (b) { return /^More/.test((b.textContent || '').trim()); })[0];
    if (!more) return { err: 'the playlist More chip was not found' };
    more.click();
    await new Promise(function (r) { setTimeout(r, 300); });
    const pick = function (t) { return chipsNow().filter(function (b) { return (b.textContent || '').trim() === t; })[0]; };
    const dup = pick('Make a copy');
    if (!dup) return { err: 'the Make a copy chip was not found: ' + chipsNow().map(function (b) { return (b.textContent || '').trim(); }).join(' | ') };
    const seen = [];
    const grab = async () => {
      for (let i = 0; i < 20; i++) {
        const t = (document.getElementById('vpToast') || {}).textContent || '';
        if (t && seen.indexOf(t) < 0) seen.push(t);
        await new Promise(function (r) { setTimeout(r, 50); });
      }
    };
    dup.click(); await grab();
    const vids = chipsNow().filter(function (b) { return /^🎬 Videos/.test((b.textContent || '').trim()); })[0];
    if (vids) {
      vids.click();
      await new Promise(function (r) { setTimeout(r, 300); });
      const x = document.querySelector('#plList button[aria-label^="Remove from playlist"]');
      if (x) { x.click(); await grab(); }
    }
    return { seen: seen, hadVideos: !!vids };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Copy made|Removed from the playlist/.test(t); }),
    'a refused playlist write must not announce the edit; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused playlist copy and row remove are not announced');
}).catch(e => { console.error(e); process.exitCode = 1; });
