// Round 9376: the replace notice counted every chosen file as a video, so a file the app then marked "Could not play"
// was announced as "Added 1 video" - a claim about the file's type made before anything had tried to open it. The
// notice waits for the first file's own outcome now: a file that loads speaks as before, one that fails drops the
// count and keeps the part that is still true ("1 file replaced"), and with nothing left to say it says nothing.
// The second half of this test is what stops the fix passing by never toasting at all.
const fs = require('node:fs');
const assert = require('node:assert/strict');
// Round 11942 (w2): this guard needs a file the app really accepts as a video, and /tmp/uf/good.mp4 is created by
// nothing in this repository - so on a clean tree the guard was red with ENOENT, and invented bytes are not enough: the
// app refuses them and the "Added 1 video" wait times out. It now says what it needs and how to make it.
const good = (() => {
  try { return fs.readFileSync('/tmp/uf/good.mp4'); } catch (e) {
    console.error('FAIL this guard needs a real mp4 at /tmp/uf/good.mp4, and nothing in this repository creates one. '
      + 'Make it with: sh scripts/make-clip.sh /tmp/uf/good.mp4 mp4');
    process.exit(1);
  }
})();
require('./round445-harness.cjs')(async ({ p }) => {
  const watch = () => p.evaluate(() => {
    window.__said9376 = [];
    if (window.__obs9376) window.__obs9376.disconnect();
    const grab = () => { const el = document.getElementById('vpToast'); if (!el || !el.classList.contains('show')) return; const x = (el.textContent || '').trim(); if (x && window.__said9376.indexOf(x) < 0) window.__said9376.push(x); };
    window.__obs9376 = new MutationObserver(grab);
    window.__obs9376.observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  const said = () => p.evaluate(() => window.__said9376 || []);
  const quiet = () => p.waitForFunction(() => { const el = document.getElementById('vpToast'); return !el || !el.classList.contains('show'); }, null, { timeout: 20000 });
  // control: a real video is announced
  await p.locator('#lpFile').setInputFiles({ name: 'first.mp4', mimeType: 'video/mp4', buffer: good });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await quiet();
  await watch();
  await p.locator('#lpFile').setInputFiles({ name: 'second.mp4', mimeType: 'video/mp4', buffer: good });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(1200);
  const goodSaid = await said();
  assert.ok(goodSaid.some(t => /Added 1 video/.test(t)), 'a real video is still announced as added: ' + JSON.stringify(goodSaid));
  await quiet();
  await watch();
  await p.locator('#lpFile').setInputFiles({ name: 'notavideo.mp4', mimeType: 'video/mp4', buffer: Buffer.from('<!doctype html><html><body>not a video</body></html>') });
  await p.waitForTimeout(3500);
  const badSaid = await said();
  assert.ok(!badSaid.some(t => /video/i.test(t)), 'a file that cannot play is not counted as a video: ' + JSON.stringify(badSaid));
  const state = await p.evaluate(() => {
    const err = document.querySelector('#lpFileErr');
    const row = document.querySelector('#lpQueue button[data-file-index="0"]');
    return { fail: !!(row && row.querySelector('.file-fail')), errShown: !!(err && !err.hidden), errText: err ? (err.textContent || '').trim() : '' };
  });
  assert.equal(state.fail, true, 'the row keeps its failure mark');
  assert.equal(state.errShown, true, 'the row keeps its own line, which is the specific message');
  assert.ok(state.errText.length > 10, 'the line says something: ' + JSON.stringify(state.errText));
  assert.ok(badSaid.some(t => /1 file replaced/.test(t)), 'the part that is still true is still said: ' + JSON.stringify(badSaid));
  await quiet();
  await watch();
  await p.locator('#lpFile').setInputFiles({ name: 'third.mp4', mimeType: 'video/mp4', buffer: good });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(1200);
  const again = await said();
  assert.ok(again.some(t => /Added 1 video/.test(t)), 'and a real video after a broken one is announced again: ' + JSON.stringify(again));
  console.log('PASS a file that cannot play is not counted as added, the row keeps its own line, and a real video is still announced');
}).catch(e => { console.error(e); process.exitCode = 1; });
