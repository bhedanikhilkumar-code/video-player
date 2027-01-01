// Run: node tests/round7465-playlist-edits-refused.browser.cjs
// Round 7465: six playlist edit chips (remove watched, remove duplicates, reverse, shuffle, keep the first N,
// sort A to Z) rewrote the list, called savePlaylists() without reading the result and then said what they had
// done, so on a full device the playlist came back as it was while the app had announced the edit. All six
// wait for the write now and the storage note is the only thing said when it was refused.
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
    if (!more) return { err: 'the playlist More chip was not found: ' + chipsNow().map(function (b) { return (b.textContent || '').trim(); }).join(' | ') };
    more.click();
    await new Promise(function (r) { setTimeout(r, 300); });
    const pick = function (t) { return chipsNow().filter(function (b) { return (b.textContent || '').trim() === t; })[0]; };
    const rev = pick('Reverse order'), az = pick('Sort A-Z');
    if (!rev || !az) return { err: 'the playlist edit chips were not found: ' + chipsNow().map(function (b) { return (b.textContent || '').trim(); }).join(' | ') };
    const seen = [];
    const grab = async () => {
      for (let i = 0; i < 20; i++) {
        const t = (document.getElementById('vpToast') || {}).textContent || '';
        if (t && seen.indexOf(t) < 0) seen.push(t);
        await new Promise(function (r) { setTimeout(r, 50); });
      }
    };
    rev.click(); await grab();
    az.click(); await grab();
    return { seen: seen, order: Array.prototype.slice.call(document.querySelectorAll('#plList .lib-item')).length };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Playlist order reversed|Playlist sorted A to Z/.test(t); }),
    'a refused playlist write must not announce the edit; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused playlist edit is not announced');
}).catch(e => { console.error(e); process.exitCode = 1; });
