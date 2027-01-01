/* Round 8185 (w2): the per-file subtitle shift is written straight to localStorage, and both writers - the
   <track> store (vp-suboff.v1, round 6006) and the local-file store (vp-suboff314.v1, round 8108) - did it
   inside a bare catch. On a device whose storage is full the nudge looked saved, no warning appeared, and the
   correction was gone the next time the file was opened. The value is not re-derived on load (both loaders read
   only the store), so it really is lost - that is why this is the round-475 class and not a cosmetic one.
   Driven in the app on the local-file path: a video and a subtitle file are opened, the storage refuses the
   shift write, and the nudge is pressed. The check is that the storage warning appears and that the store is
   unchanged - the point is not that the save failed (it must) but that the reader is told.
   Not covered: the <track> store, which needs a real <track> subtitle source this harness does not build; it
   takes the same warning through the same call, and the line is in the diff. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await pick();
  const srt = Buffer.from('1\n00:00:01,000 --> 00:00:03,000\nHello there\n', 'utf8');
  await p.locator('#subFile314').setInputFiles([{ name: 'sample.srt', mimeType: 'text/plain', buffer: srt }]);
  await p.waitForFunction(() => {
    const m = document.getElementById('subMsg314');
    return m && m.textContent.trim().length > 0;
  }, null, { timeout: 8000 });

  const before = await p.evaluate(() => localStorage.getItem('vp-suboff314.v1'));
  await p.evaluate(() => {
    window.__set314 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-suboff314.v1' || k === 'vp-suboff.v1') throw new DOMException('full', 'QuotaExceededError');
      return window.__set314.call(this, k, v);
    };
  });
  // The nudge chip sits inside a collapsed panel in this harness (zero size), so it is pressed through the
  // element's own click - the app's handler, not a synthetic event on a hidden box.
  await p.evaluate(() => document.getElementById('subFwd314').click());
  // Wait for the warning, but assert on it rather than letting a timeout be the failure: a missing note is the
  // defect, and the message should say so.
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return t && /storage is full or blocked/i.test(t.textContent);
  }, null, { timeout: 8000 }).catch((e) => { throw new Error('round8185: the note saying storage is full or blocked never appeared, which is the defect this guard exists to catch: ' + e.message); });
  const after = await p.evaluate(() => localStorage.getItem('vp-suboff314.v1'));
  const toast = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent) || '');
  await p.evaluate(() => { Storage.prototype.setItem = window.__set314; });

  assert.equal(after, before, 'the refused write did not change the store: ' + JSON.stringify(after));
  assert.match(toast, /Could not save: browser storage is full or blocked/i, 'the reader is told the nudge was not saved: ' + JSON.stringify(toast));
  console.log('PASS round 8185: a refused subtitle-shift write says so instead of looking saved');
});
