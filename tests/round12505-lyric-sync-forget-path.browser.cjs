// Round 12505: a forget path for the lyric timing store, in the shape the Continue card published.
//
// The Remembered videos card lists every per-video memory by reading and writing its store directly. It cannot do that for
// vp-lyr-sync.v1: this module keeps an in-memory copy and merges it on every save, so a row deleted behind its back would be
// written straight back by the next save. This is the removal path it can call instead, and it answers the way
// __vpResumeForget does: { gone, kept, res }.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ dQw4w9WgXcQ: 'line one\nline two' }));
    localStorage.setItem('vp-lyr-sync.v1', JSON.stringify({ dQw4w9WgXcQ: [1, 5], othervideo1: [2, 6] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1200);

  // The path exists and answers in the published shape.
  const shape = await p.evaluate(() => typeof window.__vpLyrSyncForget);
  assert.equal(shape, 'function', 'the forget path is published for the card to call: ' + JSON.stringify(shape));

  // Forgetting this video takes its times out of the store and leaves the other video's alone.
  const got = await p.evaluate(() => window.__vpLyrSyncForget('dQw4w9WgXcQ'));
  assert.equal(got && got.gone, true, 'the removal landed: ' + JSON.stringify(got));
  const store = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1') || '');
  assert.ok(store.indexOf('dQw4w9WgXcQ') < 0, 'the store no longer holds this video: ' + JSON.stringify(store));
  assert.ok(store.indexOf('othervideo1') >= 0, "and another video's times are untouched: " + JSON.stringify(store));

  // The hazard the card named: the module's own memory must forget it too, or the next save writes it back.
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find(x => /0\.5s/.test(x.textContent) && /\u23EA/.test(x.textContent)); if (b) b.click(); });
  await p.waitForTimeout(800);
  const afterNudge = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1') || '');
  const said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(afterNudge.indexOf('dQw4w9WgXcQ') < 0, 'a later save does not write the forgotten video back: ' + JSON.stringify(afterNudge));
  assert.ok(/Sync the lyrics first/.test(said), 'and the chip knows there are no times to move: ' + JSON.stringify(said));

  // A refused removal puts the times back and says so, so the card can tell the person it stayed.
  await p.evaluate(() => {
    const cur = JSON.parse(localStorage.getItem('vp-lyr-sync.v1') || '{}');
    cur.dQw4w9WgXcQ = [1, 5];
    localStorage.setItem('vp-lyr-sync.v1', JSON.stringify(cur));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-lyr-sync.v1', newValue: JSON.stringify(cur) }));
  });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-lyr-sync.v1') throw new Error('QuotaExceededError'); return window.__realSet.call(this, k, v); };
  });
  const kept = await p.evaluate(() => window.__vpLyrSyncForget('dQw4w9WgXcQ'));
  const store2 = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1') || '');
  assert.equal(kept && kept.kept, true, 'a refused removal answers kept: ' + JSON.stringify(kept));
  assert.ok(store2.indexOf('1,5') >= 0 || store2.indexOf('1, 5') >= 0, 'and the times are still stored: ' + JSON.stringify(store2));
  assert.deepEqual(errors, []);
  console.log('PASS the lyric timing store has a forget path the card can call');
}).catch(e => { console.error(e); process.exitCode = 1; });
