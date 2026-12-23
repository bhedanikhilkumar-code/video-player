// Round 13768 (w11): one refused action says the same warning three times.
//
// With every write refused, one press of "+ Add to queue" put the app's one refusal sentence on the line, said it again
// 900 ms later as the storage warning behind it, and then put the line it displaced back on the queue - so the same
// sentence came round a third time six seconds later. Measured on the base: paints at 4.3 s, 5.2 s and 11.3 s, one
// distinct sentence. A displaced note that says something else still comes back (round 8725); one that says the same
// words says nothing new.
// GUARD-BUDGET: 120 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const ARM = () => {
  const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  window.__notes = [];
  const t = document.getElementById('vpToast');
  if (!t) return 'no toast region';
  new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__notes.push({ t: Math.round(performance.now()), text: norm(x) }); })
    .observe(t, { childList: true, characterData: true, subtree: true });
  Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); };
  return 'armed';
};

(async () => {
  await harness(async ({ p, boot }) => {
    const fresh = async () => {
      await boot();
      await p.waitForTimeout(1200);
      await p.evaluate(() => { localStorage.clear(); const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.lang = 'en'; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1500);
    };
    const clickAdd = () => p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button')).find((x) => x.offsetParent !== null && /add to queue/i.test(x.textContent || ''));
      if (!b) return -1;
      b.click();
      return Math.round(performance.now());
    });
    const notes = () => p.evaluate(() => window.__notes.slice());

    // Half one: a note that says something else, displaced by the refusal, is still read again (round 8725).
    await fresh();
    assert.equal(await p.evaluate(ARM), 'armed');
    await p.evaluate(() => { window.toast('Round 13768 test note', 9000); });
    await p.waitForTimeout(400);
    const t1 = await clickAdd();
    assert.ok(t1 > 0, 'the queue control was not found');
    await p.waitForTimeout(12000);
    const n1 = await notes();
    const back = n1.filter((n) => /Round 13768 test note/.test(n.text) && n.t > t1 + 3000);
    assert.ok(back.length >= 1, 'a displaced note with different words must still be read again; notes: ' + JSON.stringify(n1));

    // Half two: the refusal itself is said once, not again six seconds later.
    await fresh();
    assert.equal(await p.evaluate(ARM), 'armed');
    const t2 = await clickAdd();
    assert.ok(t2 > 0, 'the queue control was not found');
    await p.waitForTimeout(11500);
    const n2 = await notes();
    const refusal = n2.filter((n) => /Could not save: browser storage is full or blocked/.test(n.text));
    assert.ok(refusal.length >= 1, 'the refusal itself must be said; notes: ' + JSON.stringify(n2));
    const late = refusal.filter((n) => n.t > t2 + 3000);
    assert.equal(late.length, 0, 'one refused action says the refusal once, not again later; paints: ' + JSON.stringify(n2));
  });
  console.log('round13768: one refused action says the refusal once');
})().catch((e) => { console.error('round13768 FAIL: ' + (e && e.message)); process.exit(1); });
