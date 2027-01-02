// GUARD-BUDGET: 110 s - four cases on one page, each with its own reload (5 s chip, 10 s chip, a 29 second break, the row
// off), measured 85 s alone on this box; the pause lengths are jumped, not replayed, so the cost is the four boots.
// Run with: node tests/round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause.browser.cjs
//
// Round 12729 (lane 11, the settings sentences). The Rewind after a pause row says: "After a pause of 30 seconds or more,
// Play goes back a few seconds so the story comes back to you."
//
// A pin, test-only, of the rule at its boundary, measured with the page clock: a 30-second break rewinds, a 29-second
// break does not, off means off, and the seconds it goes back are the ones picked on the chips (5 vs 10 differ by five).
//
// Round 17231 re-formed it so it can run in a lane. It drove each break with p.clock.runFor(breakMs), which replays every
// timer the page sets tick by tick, and it never finished: killed at 120 s, then alone at 300 s with no verdict. The breaks
// are jumped now (p.clock.fastForward), and the second the video sat at is pinned with the fixture's own hold, because
// between deliveries the app's own clock drifts and the seek then carries the drift instead of the number the chips name.
// What the rule reads is still the app's own Date.now() pair - pause stamp and resume - so the 30 second boundary is
// measured, not simulated away: 29 s sends nothing and 30 s sends exactly one seek.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fake = require('./fake-player-iframe.cjs');
  const seeks = async () => (await fake.commands(p)).filter((c) => c.func === 'seekTo').map((c) => c.args[0]);
  let clocked = false;
  const run = async (rwPause, breakMs) => {
    await p.evaluate((rwPause) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, rwPause: rwPause }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    }, rwPause);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await fake.install(p);
    await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
    await p.waitForTimeout(2500);
    // one fake clock for the whole guard: the app's pause stamp and its resume reading both come from it
    if (!clocked) { await p.clock.install({ time: new Date('2026-12-19T12:00:00') }); clocked = true; }
    const frame = await fake.playerFrame(p);
    const before = (await seeks()).length;
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    // the video sits at 1:00 and stays there: the hold keeps reporting the same currentTime until the case lets go
    await frame.evaluate(() => window.__fakeHold(60));
    await frame.evaluate(() => reply({ event: 'infoDelivery', info: { currentTime: 60, duration: 200, muted: false } }));
    await p.waitForTimeout(700);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 2 }));
    await p.waitForTimeout(400);
    await p.clock.fastForward(breakMs);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    await p.waitForTimeout(700);
    const after = await seeks();
    await frame.evaluate(() => window.__fakeRelease());
    return after.slice(before);
  };

  const five = await run(5, 30000);
  assert.equal(five.length, 1, 'a 30-second break rewinds once: ' + JSON.stringify(five));
  assert.equal(five[0], 55, 'and it goes back the five seconds the chip names, from the second the video sat at: ' + JSON.stringify(five));

  const ten = await run(10, 30000);
  assert.equal(ten.length, 1, 'a 30-second break rewinds once with 10 picked too: ' + JSON.stringify(ten));
  assert.ok(five[0] - ten[0] > 0 && Math.abs((five[0] - ten[0]) - 5) <= 2,
    'the 10-second chip goes back five seconds further than the 5-second one: 5s -> ' + five[0] + ', 10s -> ' + ten[0]);

  const short = await run(5, 29000);
  assert.equal(short.length, 0, 'a 29-second break is not 30, so Play does not rewind: ' + JSON.stringify(short));

  const off = await run(0, 30000);
  assert.equal(off.length, 0, 'with the row off, a long break does not rewind: ' + JSON.stringify(off));

  assert.deepEqual(errors, []);
  console.log('round12729: the rewind waits for the 30-second pause it names, and goes back the seconds picked');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });

