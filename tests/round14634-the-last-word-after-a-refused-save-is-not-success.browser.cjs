// Round 14634 (w5): after a refused save the last word on screen was a success line.
// With the store refusing every write (a full disk or private mode), opening a file warns "Could not save: browser
// storage is full or blocked" and then the queue's own note lands on top of it: measured, the element ended on
// "Added 1 video · 1 file replaced" and nothing on screen said the save had failed. The note is the last word about
// the action, so a refusal from the same breath is named in it - the success line and the refusal together.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await p.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k).startsWith('zz-')) return orig.call(this, k, v);
      const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
    };
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  const seen = [];
  const poll = async (ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const t = await p.evaluate(() => (document.querySelector('.vp-toast-text3391') || {}).textContent || '');
      if (t && seen[seen.length - 1] !== t) seen.push(t);
      await p.waitForTimeout(120);
    }
  };
  await pick([files[0]]);
  await poll(1600);
  await pick([files[1]]);
  await poll(3000);
  const last = seen[seen.length - 1] || '';
  assert.ok(/storage is full or blocked/i.test(last),
    'the last line on screen says the save failed (' + JSON.stringify(seen) + ')');
  assert.ok(/Added 1 video/i.test(last), 'and it still says what the action did (' + JSON.stringify(seen) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the last word after a refused save names the refusal, not only the success');
});
