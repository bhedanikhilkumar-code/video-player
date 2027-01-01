// Round 9140: the toast is where the app confirms a save, names a refusal and offers Undo, and to a screen
// reader it was silent on its first use. The container was created inside the toast function and filled in the
// same synchronous turn, so the live region arrived already containing its text - and a reader announces a
// change inside a region that was there before the words, not a region that arrives with them. Later notes
// reuse the container, so this never showed up by hand: measured with a MutationObserver, the first insertion
// carried textContent "probe note" with role=status and aria-live=polite.
//
// This asserts the relationship rather than the fix: the region exists and is empty before the first note, and
// the first note fills it instead of creating it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const before = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return { present: !!t, text: t ? t.textContent : null, role: t ? t.getAttribute('role') : null, live: t ? t.getAttribute('aria-live') : null };
  });
  assert.equal(before.present, true, 'the note region exists before the first note, so a reader has somewhere to hear it');
  assert.equal(before.text, '', 'and it is empty, so the first note is a change inside it, not a region arriving with its text');
  assert.equal(before.role, 'status', 'the region a reader watches for a note');
  assert.equal(before.live, 'polite', 'polite, because a note must not cut across what the person is doing');

  const seen = await p.evaluate(() => new Promise(resolve => {
    const existing = document.getElementById('vpToast');
    existing.__vpBefore9140 = true;   // the element a reader already had; the note may move it, not replace it
    const created = [], moved = [];
    const mo = new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.id === 'vpToast') (n.__vpBefore9140 ? moved : created).push((n.textContent || '').trim()); });
    mo.observe(document.body, { childList: true, subtree: true });
    window.toast('Saved.');
    setTimeout(() => { mo.disconnect(); resolve({ created, moved, text: (document.getElementById('vpToast') || {}).textContent }); }, 250);
  }));
  assert.deepEqual(seen.created, [], 'the first note does not create a region - a region created with its text in it is never announced: ' + JSON.stringify(seen));
  assert.match(seen.text, /Saved\./, 'and the words land in it: ' + JSON.stringify(seen));
  console.log('PASS the note region is there and empty before the first note: ' + JSON.stringify(seen));
}).catch(error => { console.error(error); process.exitCode = 1; });
