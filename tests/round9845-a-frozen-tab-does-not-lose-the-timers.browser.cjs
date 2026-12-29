// Round 9845 (timers lane): what the timers do when the tab is not running.
// Chrome throttles, and can freeze, a background tab, so a timer that counts its own ticks drifts there while one that
// holds a wall-clock deadline reads correctly the moment the page runs again.
// The stall is the debugger paused: that stops the page's JS outright. Page.setWebLifecycleState frozen was tried first
// and is a no-op here - a plain 100 ms interval kept counting straight through it (round 9846 measured 10 ticks before,
// 40 after three seconds of it), and headless cannot hide a tab either (bringing another page to the front leaves
// document.hidden false), so a guard built on it would have been asserting nothing.
// Measured on the tip: a sleep timer with 7 seconds left, stalled for 12, fires as soon as the page runs again - store
// cleared, file paused, "Sleep timer finished - paused. Press Play to continue." The same stall against the take-a-break
// card (a one-minute break, stalled for 62) also closed it and resumed the file; that half is left out of this guard
// because a real minute of stalling makes the test too slow for the suite, and round 9844 already pins the card's own end.
// Nothing was false, so this is the guard for the shapes.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9845-a-frozen-tab-does-not-lose-the-timers.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, c, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const cdp = await c.newCDPSession(p);
  const freeze = async (ms) => {
    await cdp.send('Debugger.enable');
    await cdp.send('Debugger.pause');
    await new Promise((r) => setTimeout(r, ms));
    await cdp.send('Debugger.resume');
  };

  await boot();
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  // the sleep timer: seven seconds left, then the page stops running for thirty
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 7000)));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(1000);
  const armed = await p.evaluate(() => ({ label: document.getElementById('sleepLabel').textContent, paused: document.querySelector('#lpVideo').paused }));
  assert.match(armed.label, /^Pauses in /, 'the timer is counting before the stall (' + JSON.stringify(armed) + ')');
  assert.equal(armed.paused, false, 'and the file is playing');

  await freeze(12000);
  await p.waitForTimeout(1500);
  const fired = await p.evaluate(() => ({
    label: document.getElementById('sleepLabel').textContent,
    store: localStorage.getItem('vp-sleep-end.v1'),
    paused: document.querySelector('#lpVideo').paused,
  }));
  assert.equal(fired.store, null, 'the timer fired once the page ran again (' + JSON.stringify(fired) + ')');
  assert.equal(fired.paused, true, 'and the file it stopped is paused');
  assert.match(fired.label, /Sleep timer finished - paused/, 'and the card says what happened (' + fired.label + ')');

  console.log('PASS a stalled tab does not lose the sleep timer: it fires, and the file it stopped is left paused');
});
