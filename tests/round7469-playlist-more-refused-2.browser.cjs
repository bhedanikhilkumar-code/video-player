// Run: node tests/round7469-playlist-more-refused-2.browser.cjs
// Round 7469: six more playlist chips - Update, Merge into, Split, To top, Sort by rating and Delete - called
// savePlaylists() without reading the result and then announced what they had done, so on a full device the
// playlist came back as it was while the app had said otherwise. All six stop at the write now; the storage
// note is the only thing said when it was refused.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'First', items: [{ id: 'fff00000001', title: 'a' }] },
      { name: 'Second', items: [{ id: 'fff00000002', title: 'b' }, { id: 'fff00000003', title: 'c' }] }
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
    const acts = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-acts'));
    if (acts.length < 2) return { err: 'expected two playlist action rows, saw ' + acts.length };
    const more = Array.prototype.slice.call(acts[1].querySelectorAll('button')).filter(function (b) { return /^More/.test((b.textContent || '').trim()); })[0];
    if (!more) return { err: 'the second playlist More chip was not found' };
    more.click();
    await new Promise(function (r) { setTimeout(r, 300); });
    const pick = function (t) {
      return Array.prototype.slice.call(acts[1].querySelectorAll('button')).filter(function (b) { return (b.textContent || '').trim() === t; })[0];
    };
    const top = pick('To top');
    if (!top) return { err: 'the To top chip was not found: ' + Array.prototype.slice.call(acts[1].querySelectorAll('button')).map(function (b) { return (b.textContent || '').trim(); }).join(' | ') };
    const seen = [];
    const grab = async () => {
      for (let i = 0; i < 20; i++) {
        const t = (document.getElementById('vpToast') || {}).textContent || '';
        if (t && seen.indexOf(t) < 0) seen.push(t);
        await new Promise(function (r) { setTimeout(r, 50); });
      }
    };
    top.click(); await grab();
    return { seen: seen };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Moved to the top/.test(t); }),
    'a refused playlist write must not announce the move; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused playlist move is not announced');
}).catch(e => { console.error(e); process.exitCode = 1; });
