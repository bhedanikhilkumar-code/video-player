// Round 10751 (w12): the snoozed alarm that quiet hours swallowed said nothing at all.
//
// Round 10745 made the daily alarm say when quiet hours kept it silent. Its snooze did not get the same treatment: the
// chip says "Snoozed for 10 minutes - keep this tab open, the ring needs it", and ten minutes later, if quiet hours have
// come on in between, the timer returns without a word. The person was told to keep the tab open for a ring that will
// never come, and nothing tells them - the same silence 10745 removed from the alarm itself.
//
// The tick is driven here rather than waited out: the app's own ten-minute timeout is captured and called, and quiet
// hours are switched on through the app's own __vpQuiet293 hook, which is what the snooze asks. Everything else is the
// real chip, the real sentence, the real ring function.
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    // the ten-minute wait, captured so the test can arrive at it
    const orig = window.setTimeout;
    window.__snz311 = null;
    window.setTimeout = function (fn, ms) { if (ms === 600000) { window.__snz311 = fn; return 0; } return orig.apply(window, arguments); };
    // and the ring, counted, because a test cannot hear it
    window.__rung = 0;
    const ring = window.__vpAlarmRing295;
    window.__vpAlarmRing295 = function () { window.__rung++; if (ring) return ring.apply(this, arguments); };
  });

  const hooked = await p.evaluate(() => typeof window.__vpAlarmJustRang311 === 'function');
  assert.equal(hooked, true, 'the alarm row exposes its own ring hook, which is how the chip is offered');

  await p.evaluate(() => window.__vpAlarmJustRang311());
  // the chip lives in the alarm row, inside a folded section: it is offered (not hidden), and the test presses it the
  // way the row's own markup would, rather than depending on a section being open
  const offered = await p.evaluate(() => { const b = document.getElementById('alarmSnoozeBtn311'); return !!b && b.hidden === false; });
  assert.equal(offered, true, 'the snooze chip is offered after a ring');
  await p.evaluate(() => document.getElementById('alarmSnoozeBtn311').click());
  await p.waitForTimeout(400);

  const said = await p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
  assert.match(said, /Snoozed for 10 minutes/, 'the chip says what it did: ' + JSON.stringify(said));

  // ten minutes later, and quiet hours have started in between
  await p.evaluate(() => { window.__vpQuiet293 = function () { return true; }; window.__snz311(); });

  let after = '';
  for (let i = 0; i < 20; i++) {
    await p.waitForTimeout(500);
    after = await p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
    if (/Quiet hours/.test(after)) break;
  }
  const rung = await p.evaluate(() => window.__rung);

  assert.equal(rung, 0, 'quiet hours keep the snoozed alarm silent, and that is not this round');
  assert.match(after, /Quiet hours are on - the snoozed alarm did not ring/,
    'the snooze says quiet hours swallowed it instead of vanishing: ' + JSON.stringify(after));

  console.log('PASS: a snoozed alarm that quiet hours swallowed says so.');
}).catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
