// Round 9305: an undo that could not be written does not say it restored the list.
//
// The recent-downloads card offers Undo after Clear. That undo wrote the snapshot back and the note said "Recent
// downloads restored" whatever the write did, so a refused restore was announced as a restore - the list showed
// it and the next open showed it undone. Round 8851 fixed exactly this for the library's own undos by making the
// note read the write's result; this card lives outside that closure, so its undo could not ask. It can now.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.route(API + '/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  // Round 17338 (w13): the note is recorded as it paints, from the first frame, so a sentence that comes and goes inside the wait is
  // still read - a fixed read could miss a lie that expired, and then the anti-lie assert below could never fail.
  await p.addInitScript(() => {
    window.__vpNoteLog = [];
    const tick = () => {
      const t = document.getElementById('vpToast');
      const s = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (s && window.__vpNoteLog[window.__vpNoteLog.length - 1] !== s) window.__vpNoteLog.push(s);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  // Two recent downloads on the card, put there the way the app stores them.
  await p.evaluate(() => localStorage.setItem('vp-dl-hist', JSON.stringify([
    { url: 'https://fixture.example/one.mp4', title: 'One', kind: 'video', t: Date.now() },
    { url: 'https://fixture.example/two.mp4', title: 'Two', kind: 'video', t: Date.now() - 1000 }
  ])));
  await p.evaluate(() => window.__dlHistRender());
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 2, 'the card shows the two rows');

  /* Round 17338 (w13): the clear grew a confirm step (round 189's glass dialog, `await window.vpConfirm("Clear the download history?
     {n} entries will be removed.", "Clear")`). This guard clicked and read the rows at once, so it read a page where the dialog was still
     open and nothing had been attempted - red for the wrong reason. The dialog is answered the way a person answers it. */
  const answerClear = async () => {
    for (let i = 0; i < 40; i++) {
      const done = await p.evaluate(() => {
        const box = document.getElementById('vpAskMessage');
        if (!box || box.offsetParent === null || !(box.textContent || '').trim()) return false;
        let scope = box.parentElement; while (scope && scope.querySelectorAll('button').length === 0) scope = scope.parentElement;
        const b = [...(scope || document).querySelectorAll('button')].find((x) => /^Clear$/i.test((x.textContent || '').trim()));
        if (!b) return false; b.click(); return true;
      });
      if (done) return true;
      await p.waitForTimeout(250);
    }
    return false;
  };
  await p.locator('#dlHistClear').click();
  await answerClear();
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 0, 'Clear takes them');
  await p.waitForFunction(() => !!document.querySelector('#vpToast .vp-undo'), null, { timeout: 8000 });

  // From here the device refuses this store, so the restore cannot land.
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-dl-hist') throw new DOMException('QuotaExceededError', 'QuotaExceededError'); return real.call(this, k, v); };
  });
  await p.locator('#vpToast .vp-undo').click();
  // Round 17338 (w13): the warning is raised after the app's own short delay (storageWarn waits 900 ms so a burst of refusals says so
  // once), so the note is waited for instead of read at a fixed 600 ms - which read the old "cleared" line and called it a lie.
  await p.waitForFunction(() => (window.__vpNoteLog || []).some((t) => /Could not save|restored/i.test(t)), null, { timeout: 8000 }).catch(() => {});
  const said = await p.evaluate(() => (window.__vpNoteLog || []).join(' | '));
  assert.doesNotMatch(said, /Recent downloads restored/, 'the note does not claim a restore that did not happen (' + said + ')');
  assert.match(said, /Could not save/, 'it says the save was refused instead (' + said + ')');
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 0, 'and the card shows what is really there');
  console.log('PASS an undo whose write was refused says the save failed instead of claiming the list came back');
}).catch(error => { console.error(error); process.exitCode = 1; });
