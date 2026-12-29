// Round 8404 (worker 4): the file row's reason changes with state, and says which state it is in.
//
// Prev and Next are disabled both when nothing is open and when the reader is already at that end of the list. Those
// are different facts: one names a control to use, the other states a boundary. The test drives both without a real
// file - opening the row is what Close files' own enabled state means, and the watcher sees that change.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);
  const read = () => p.evaluate(() => {
    const one = (id) => {
      const c = document.getElementById(id);
      if (!c) return { missing: true };
      const ref = c.getAttribute('aria-describedby');
      return { disabled: !!c.disabled, ref: ref || '', said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    };
    return { prev: one('lpPrev'), next: one('lpNext'), close: one('lpClose') };
  });
  const before = await read();
  console.log('  nothing open: prev "' + before.prev.said + '", next "' + before.next.said + '", close "' + before.close.said + '"');
  assert.equal(before.prev.disabled, true, 'with nothing open Prev is disabled');
  assert.ok(/Open a file first/.test(before.prev.said), 'Prev must name the missing step: got "' + before.prev.said + '"');
  assert.ok(/Open a file first/.test(before.next.said), 'Next must name the missing step: got "' + before.next.said + '"');
  assert.ok(/Open a file first/.test(before.close.said), 'Close must name the missing step: got "' + before.close.said + '"');

  // now the row as it is with a file open: Close is enabled, and Prev/Next are still disabled because it is a one-file
  // list, which is the boundary case rather than the missing-step case
  const after = await p.evaluate(async () => {
    const close = document.getElementById('lpClose');
    close.disabled = false;
    await new Promise((r) => setTimeout(r, 80));
    const one = (id) => {
      const c = document.getElementById(id);
      const ref = c.getAttribute('aria-describedby');
      return { ref: ref || '', said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    };
    const out = { prev: one('lpPrev'), next: one('lpNext') };
    close.disabled = true;
    await new Promise((r) => setTimeout(r, 80));
    return out;
  });
  console.log('  one file open: prev "' + after.prev.said + '", next "' + after.next.said + '"');
  assert.equal(after.prev.said, 'This is the first file in the list.', 'with a file open and Prev still disabled, the reason is the boundary');
  assert.equal(after.next.said, 'This is the last file in the list.', 'with a file open and Next still disabled, the reason is the boundary');
  assert.notEqual(after.prev.said, before.prev.said, 'the two states must not read the same');

  const back = await read();
  assert.ok(/Open a file first/.test(back.prev.said), 'closing the file must put the missing-step reason back');
  console.log('PASS: the file row names the missing step when nothing is open and states the boundary when the reader ' +
    'is at the end of the list');
});
