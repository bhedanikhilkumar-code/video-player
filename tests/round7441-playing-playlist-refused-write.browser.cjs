// Run: node tests/round7441-playing-playlist-refused-write.browser.cjs
// Round 7441: the three "Playing the playlist" chips (the Play chip, the resume chip and a
// playlist row) toasted before they wrote, so on a full device the app said it had queued the
// playlist a moment before the storage note said the queue was never saved. The write now
// happens first and the toast follows its result; playback itself is unchanged, so a refused
// write still starts the first video - it just does not claim the queue was kept.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Mix', items: [{ id: 'aaa00000001', title: 'one' }, { id: 'aaa00000002', title: 'two' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const btn = Array.from(document.querySelectorAll('button')).find(function (b) {
      return (b.textContent || '').trim() === 'Play' && /Mix/.test(b.getAttribute('aria-label') || '');
    });
    if (!btn) return { err: 'the playlist Play chip was not found' };
    btn.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    const srcs = Array.from(document.querySelectorAll('iframe, video')).map(function (f) { return f.src || ''; });
    return { seen: seen, link: (document.getElementById('lpLinkIn303') || {}).value || '', srcs: srcs };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Playing the playlist/.test(t); }),
    'a refused write must not claim the playlist was saved; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  const started = /aaa00000001/.test(out.link) || out.srcs.some(function (u) { return /aaa00000001/.test(u); });
  assert.ok(started, 'playback still starts on the first playlist video; link ' + JSON.stringify(out.link) + ' frames ' + JSON.stringify(out.srcs.slice(0, 3)));
  assert.deepEqual(errors, []);
  console.log('PASS a refused write still starts the playlist and does not claim it was saved');
}).catch(e => { console.error(e); process.exitCode = 1; });
