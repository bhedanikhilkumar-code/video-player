// Round 9141: a refusal is often the first thing a fresh page says, and round 9140 built the note region at load so
// that this case is announced. This is the assertion that stops 9140 being undone - someone making the note
// synchronous again for a good reason would restore the old defect silently, and it would hurt most on exactly this
// case. It asserts the relationship, not the sentence: the region a reader watches exists, is empty and is in the
// accessibility tree before the refusal, the same element carries the refusal, and the control's own state moved so
// the save was really attempted.
//
// The refusal is driven the way round 9136 drove it: every vp-* write refused, then the theme control clicked.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('vp-') === 0) throw new DOMException('quota', 'QuotaExceededError'); return orig.call(this, k, v); };
  });
  await boot();

  const before = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const inTree = el => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && !el.hasAttribute('hidden') && !el.closest('.sec-collapsed');
    if (t) t.__vpBefore9141 = true;
    return { present: !!t, text: t ? (t.textContent || '').trim() : null, role: t ? t.getAttribute('role') : null, live: t ? t.getAttribute('aria-live') : null, inTree: inTree(t) };
  });
  assert.equal(before.present, true, 'the region a reader watches exists before the refusal: ' + JSON.stringify(before));
  assert.equal(before.text, '', 'and it is empty, so the refusal is a change inside it');
  assert.equal(before.role, 'status', 'status is what a reader announces');
  assert.equal(before.live, 'polite', 'polite, so a refusal does not cut across what the person is doing');
  assert.equal(before.inTree, true, 'and it is in the accessibility tree, not merely in the DOM');

  const after = await p.evaluate(() => new Promise(resolve => {
    const b = document.getElementById('themeBtn') || document.getElementById('actThemeBtn');
    const labelBefore = b ? b.getAttribute('aria-label') : null;
    const created = [];
    const mo = new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.id === 'vpToast') created.push(!!n.__vpBefore9141); });
    mo.observe(document.body, { childList: true, subtree: true });
    if (b) b.click();
    setTimeout(() => {
      mo.disconnect();
      const t = document.getElementById('vpToast');
      resolve({ clicked: !!b, labelBefore, labelAfter: b ? b.getAttribute('aria-label') : null,
        same: !!(t && t.__vpBefore9141), text: t ? (t.textContent || '').trim() : '', created });
    }, 900);
  }));
  assert.equal(after.clicked, true, 'the theme control is on the page');
  assert.notEqual(after.labelAfter, after.labelBefore, 'the save was attempted: the control state moved on screen (' + JSON.stringify(after) + ')');
  assert.ok(after.text.length > 0, 'the refusal said something in the region: ' + JSON.stringify(after));
  assert.equal(after.same, true, 'and the words landed in the region that was already there, not in a new one: ' + JSON.stringify(after));
  assert.deepEqual(after.created.filter(x => x === false), [], 'no new note region was created for the refusal: ' + JSON.stringify(after));
  console.log('PASS a refused save lands in the region that was there before it: ' + JSON.stringify({ label: after.labelAfter, said: after.text.slice(0, 60) }));
}).catch(error => { console.error(error); process.exitCode = 1; });
