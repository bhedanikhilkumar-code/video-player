// Round 7575: when the sleep timer actually fires, the phone gives two short ticks.
// A sleep timer ends while the person is half asleep, often with the phone face down or the screen dimmed, so
// a silent pause is easy to miss and they wake to a video that stopped an hour ago. Two short ticks say the
// timer did its job. Same switch as every other tick in the app: nothing in Low-end mode, nothing when the
// person asked for reduced motion, nothing where the browser has no vibrate API (iPhone Safari).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p}) => {
  const setTimer = async (ms) => {
    await p.evaluate((ms) => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + ms)), ms);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => {
      window.__vib7575 = [];
      try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (v) { window.__vib7575.push(v); return true; } }); } catch (e) {}
      window.__vibOk7575 = typeof navigator.vibrate === 'function';
    });
  };
  const vib = () => p.evaluate(() => window.__vib7575.slice());
  await p.setViewportSize({ width: 390, height: 844 });

  // A running timer that fires in a moment.
  await setTimer(6000);
  assert.equal(await p.evaluate(() => window.__vibOk7575), true, 'the test can watch the vibrate call');
  assert.deepEqual(await vib(), [], 'nothing buzzes while the timer is still running');
  await p.waitForTimeout(7000);
  const fired = await p.evaluate(() => ({ left: localStorage.getItem('vp-sleep-end.v1'), ticks: window.__vib7575.slice() }));
  assert.equal(fired.left, null, 'the timer fired and cleared itself');
  assert.equal(fired.ticks.length, 1, `the timer firing buzzes once (${JSON.stringify(fired.ticks)})`);
  assert.ok(Array.isArray(fired.ticks[0]) && fired.ticks[0].length >= 2, `with a two-tick pattern, not a single tap (${JSON.stringify(fired.ticks[0])})`);

  // Reduced motion: the same timer stays silent.
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await setTimer(6000);
  await p.waitForTimeout(7000);
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-sleep-end.v1')), null, 'the timer fired under reduced motion');
  assert.deepEqual(await vib(), [], 'and nothing buzzed');
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  // Low-end mode: silent too.
  await setTimer(6000);
  await p.evaluate(() => document.documentElement.classList.add('low-fx'));
  await p.waitForTimeout(7000);
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-sleep-end.v1')), null, 'the timer fired in Low-end mode');
  assert.deepEqual(await vib(), [], 'and nothing buzzed there either');

  console.log('PASS the sleep timer gives two short ticks when it fires, and stays silent in Low-end mode and under reduced motion');
});
