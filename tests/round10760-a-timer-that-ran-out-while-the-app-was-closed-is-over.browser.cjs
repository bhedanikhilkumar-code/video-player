// Round 10760 (w12): a sleep timer that ran out while the app was closed is over, not a stop the app records at load.
//
// The sleep timer keeps its end in vp-sleep-end.v1 and the load path restores it - that is the right shape, and it is what
// round 10757 copied for the break. What it did with an end that had already passed is not: it accepted anything within the
// last 24 hours and called checkSleep() at load, and the fire path ran on a page where nothing had played. The card
// repainted to Off, so nothing wrong was said, but the stop was recorded all the same: sleepPaused, which every resume path
// in the app checks, and __vpSleepStopped300, which stands the queue down and cancels its recovery. A timer from last night
// then held back the app's own resumes and the queue's advance until the person pressed play - the app waiting to be told
// the night was over. A timer whose time passed while the page was closed is over; the break already works that way.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick, files }) => {
  const state = () => p.evaluate(() => {
    const chip = document.querySelector('#sleepChips .chip[data-value="0"]');
    return {
      label: ((document.getElementById('sleepLabel') || {}).textContent || '').trim(),
      off: chip ? chip.getAttribute('aria-pressed') : null,
      stored: localStorage.getItem('vp-sleep-end.v1'),
      stopped: !!window.__vpSleepStopped300,
    };
  });

  await boot();
  await pick([files[0]]);

  // a timer that ran out while the app was closed: five minutes past, then the page loads
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(new Date().getTime() - 5 * 60000)));
  await boot();
  await p.waitForTimeout(900);
  const stale = await state();
  assert.equal(stale.stopped, false,
    'a timer that ran out while the app was closed records no stop at load - that flag stands the queue down and holds back every resume: ' + JSON.stringify(stale));
  assert.equal(stale.stored, null, 'and its end is dropped from the store, so it cannot fire later either');
  assert.equal(stale.label, 'Off', 'the card says Off, because there is no timer running: ' + JSON.stringify(stale.label));
  assert.equal(stale.off, 'true', 'and Off is the lit chip');

  // a timer that is still running comes back counting, and still fires when its time arrives
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(new Date().getTime() + 10 * 60000)));
  await boot();
  await p.waitForTimeout(900);
  const live = await state();
  assert.match(live.label, /^Pauses in (9:5\d|10:00)/, 'a timer that is still running comes back counting: ' + JSON.stringify(live.label));
  assert.equal(live.stopped, false, 'and it has stopped nothing yet');

  await p.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() + 11 * 60000; });
  let fired = '';
  for (let i = 0; i < 20; i++) {
    fired = (await state()).label;
    if (/Sleep timer finished/.test(fired)) break;
    await p.waitForTimeout(300);
  }
  assert.match(fired, /Sleep timer finished/, 'and a timer that is running when its time arrives still fires: ' + JSON.stringify(fired));
  assert.equal((await state()).stopped, true, 'and that one does record the stop, because it really stopped playback');

  console.log('PASS: a sleep timer that ran out while the app was closed is dropped at load with no stop recorded, while a running one comes back counting and still fires.');
}).catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
