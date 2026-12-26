// Round 9024: the sleep card's notes queued instead of replacing each other. Tapping "-10 min"
// twice put the second note behind the first, and a run of taps left a stack of stale notes on
// the line - so the warning that the timer cannot go below eleven minutes never reached the
// screen at all. Measured on a real page: a three-hour clock timer shrunk to nine minutes still
// showed "Sleep timer: until 01:54 PM".
//
// The toast queue already has the mechanism for this - a note of the same kind replaces the one
// on screen in place - so the sleep card's notes now declare one kind. The queue itself is
// shared machinery and is untouched.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, origin, errors }) => {
  await p.goto(origin + '/?sleep=1');
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(300);

  const tap = async (n) => {
    await p.evaluate((k) => {
      for (let i = 0; i < k; i++) document.getElementById('sleepShrink').click();
    }, n);
    await p.waitForTimeout(200);
    return p.evaluate(() => ({
      toast: (document.getElementById('vpToast') || {}).textContent || '',
      label: document.getElementById('sleepLabel').textContent,
      mins: Math.round((Number(localStorage.getItem('vp-sleep-end.v1')) - Date.now()) / 60000),
    }));
  };

  await p.evaluate(() => document.querySelector('#sleepChips [data-value="60"]').click());
  await p.waitForTimeout(250);
  const setNote = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(setNote, /60/, 'the sixty-minute chip says so, got ' + JSON.stringify(setNote));

  const three = await tap(3);
  assert.match(three.toast, /-10/, 'three quick taps leave the newest note on the line, not the first, got ' + JSON.stringify(three.toast));
  assert.ok(three.mins >= 28 && three.mins <= 32, 'and the timer really moved three steps, got ' + JSON.stringify(three));

  const down = await tap(2);
  assert.ok(down.mins >= 8 && down.mins <= 12, 'five taps leave about ten minutes, got ' + JSON.stringify(down));

  const floor = await tap(1);
  assert.match(floor.toast, /11 minutes/, 'the tap that cannot act says why at once, got ' + JSON.stringify(floor.toast));
  assert.ok(floor.mins >= 8 && floor.mins <= 12, 'and it did not move the timer, got ' + JSON.stringify(floor));

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS 9024: a second tap on -10 min takes the line from the first, and the eleven-minute warning is what you see');
});
