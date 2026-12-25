// Round 10769 (w12): the sentence for a snooze that ran out while the app was closed.
//
// The promise is in the app's own words: "A snoozed video is back in Watch later". The row does come back - the wake-up
// check rides the first list repaint after the app opens, and the row is undimmed again. What does not happen is the
// sentence: measured on the tip, the row is awake 400ms into the boot and the note region is empty for the whole five
// seconds after it. The person finds the video back with no explanation of why it returned.
//
// The other half of the same promise, a snooze that runs out while the page stays open, was measured in the same round
// and does say so - so this guard is only about the boot path.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot }) => {
  const rows = () => p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).map((x) => ({ id: x.id, until: x.snoozeUntil || 0 })); }
    catch (e) { return null; }
  });
  const said = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });

  await boot();
  await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    lib.later = [{ id: 'laterrow001', title: 'Snoozed Row', ts: Date.now() - 90000000, snoozeUntil: Date.now() - 60000 }];
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  });

  // the app is opened after the snooze ran out
  await boot();

  const after = await rows();
  assert.equal(((after || [])[0] || {}).until || 0, 0, 'the row comes back by itself: ' + JSON.stringify(after));

  let heard = '';
  for (let i = 0; i < 15; i++) {
    await p.waitForTimeout(300);
    heard = await said();
    if (/A snoozed video is back in Watch later/.test(heard)) break;
  }
  assert.match(heard, /A snoozed video is back in Watch later/,
    'and the app says why it is back (' + heard + ')');

  console.log('PASS a snooze that ran out while the app was closed comes back and says so: ' + heard);
});
