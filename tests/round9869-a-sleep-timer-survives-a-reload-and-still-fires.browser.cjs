// Round 9869 (timers lane): the sleep timer across a reload. The card says "Pauses in 1:28 (05:31 AM)" and stores an end
// time, so a reload has two ways to be wrong: it can re-arm the timer from scratch (the person's 1:28 becomes 90:00), or
// it can restore the number and then never fire. Both are claims about time the app would not be keeping.
// Measured on the tip: the stored end is identical across a reload, the label comes back within a few seconds of where it
// was, and a timer with three seconds left at the reload fires three seconds later - store cleared, the file paused, and
// the card saying "Sleep timer finished - paused. Press Play to continue."
// Nothing was false; this is the guard.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9869-a-sleep-timer-survives-a-reload-and-still-fires.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

const secs = (label) => {
  const m = /Pauses in (\d+):(\d\d)/.exec(String(label || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

run(async ({ p, boot, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const read = () => p.evaluate(() => ({
    label: (document.getElementById('sleepLabel') || {}).textContent,
    store: localStorage.getItem('vp-sleep-end.v1'),
    paused: document.querySelector('#lpVideo') ? document.querySelector('#lpVideo').paused : null,
    now: Date.now(),
  }));
  const reloadWithFile = async () => {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
    await pick([files[0]]);
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
    await p.waitForTimeout(900);
  };

  await boot();
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 90000)));
  await reloadWithFile();
  const before = await read();
  assert.ok(secs(before.label) > 80, 'the timer is counting before the reload (' + before.label + ')');

  await reloadWithFile();
  const after = await read();
  assert.equal(after.store, before.store, 'the reload restores the same end, it does not re-arm (' + JSON.stringify({ before, after }) + ')');
  // the reload itself takes real seconds, so the claim is that the countdown lost no more time than actually passed
  const drift = secs(before.label) - secs(after.label);
  const elapsed = Math.round((after.now - before.now) / 1000);
  assert.ok(Math.abs(drift - elapsed) <= 2, 'and the label comes back having spent only the seconds that really passed, not re-armed at ninety minutes (' + JSON.stringify({ before, after, drift, elapsed }) + ')');

  // long enough to outlive the reload itself, short enough to watch it fire
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 14000)));
  await reloadWithFile();
  const armed = await read();
  assert.ok(armed.store, 'a short timer is still stored after the reload (' + JSON.stringify(armed) + ')');
  assert.match(String(armed.label), /^Pauses in 0:(0\d|1\d)/, 'and it is counting (' + armed.label + ')');
  await p.waitForFunction(() => !localStorage.getItem('vp-sleep-end.v1'), null, { timeout: 25000 });
  await p.waitForTimeout(600);
  const fired = await read();
  assert.equal(fired.store, null, 'it fires after the reload, and clears its end (' + JSON.stringify(fired) + ')');
  assert.equal(fired.paused, true, 'and the file it stopped is paused');
  assert.match(String(fired.label), /Sleep timer finished - paused/, 'and the card says what happened (' + fired.label + ')');

  // and a timer that ran out while the page was away is dropped quietly: it does not pause the file the person starts
  // after the reload, and the card says Off rather than claiming a pause that never happened
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() - 60000)));
  await reloadWithFile();
  const expired = await read();
  assert.equal(expired.store, null, 'an end that passed while the page was away is dropped (' + JSON.stringify(expired) + ')');
  assert.equal(expired.label, 'Off', 'and the card says Off (' + expired.label + ')');
  assert.equal(expired.paused, false, 'and the file started after the reload is playing, not paused by a timer that never saw it');

  console.log('PASS a sleep timer survives a reload with the same end, still fires, and an expired one does not pause a new file');
});
