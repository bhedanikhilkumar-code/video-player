// Round 9840 (timers lane): the Break reminder card's own promise, driven to the minute it fires.
// The card's hint says "Suggests a rest after this much active watching." and the card itself asks "Time for a short
// break?" / "Rest your eyes for a minute." with two answers. Nothing in tests/ has ever reached the moment it fires:
// its clock is a bare 5-second interval nothing can call, and its shortest choice is 15 minutes. Round 8820 named the
// eye-rest tick for the same reason; this names the break reminder's tick, so the promise can be measured instead of
// assumed.
// How the clock is driven: the tick reads Date.now() and adds at most 5 seconds per call, so the test stubs Date.now
// inside one synchronous evaluate and steps it 5 seconds per call - 180 calls is 15 minutes of watching, with no real
// waiting and no other timer able to run in between.
// What is measured: no card before 14 minutes; the card by 15.5 minutes with its own words and both answers; the file
// still playing while it is up (it suggests, it does not pause); "Keep watching" closes it and the next one arrives a
// full stretch later; "Pause for a break" closes it and pauses the file.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9840-the-break-reminder-fires-at-its-minute.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const drive = (ticks) => p.evaluate((n) => {
    const real = Date.now;
    let t = real();
    Date.now = () => t;
    try { for (let i = 0; i < n; i++) { t += 5000; window.__vpBreakTick(); } } finally { Date.now = real; }
    const c = document.getElementById('vpBreak');
    return {
      up: !!c,
      h3: c ? c.querySelector('h3').textContent : null,
      p: c ? c.querySelector('p').textContent : null,
      answers: c ? Array.prototype.map.call(c.querySelectorAll('button'), (b) => b.textContent) : [],
      paused: document.querySelector('#lpVideo').paused,
    };
  }, ticks);

  await boot();
  await p.evaluate(() => {
    localStorage.setItem('vp-break.v1', '15');
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.eyeRest = 0;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  assert.equal(await p.evaluate(() => typeof window.__vpBreakTick), 'function', 'the tick the interval calls is reachable');

  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(1000);

  const before = await drive(168);
  assert.equal(before.up, false, 'fourteen minutes of watching raises no card (' + JSON.stringify(before) + ')');

  const at = await drive(18);
  assert.equal(at.up, true, 'the card is up by fifteen and a half minutes (' + JSON.stringify(at) + ')');
  assert.equal(at.h3, 'Time for a short break?', 'the card asks its own question (' + at.h3 + ')');
  assert.equal(at.p, 'Rest your eyes for a minute.', 'the card says what the rest is (' + at.p + ')');
  assert.deepEqual(at.answers, ['Pause for a break', 'Keep watching'], 'both answers are there (' + JSON.stringify(at.answers) + ')');
  assert.equal(at.paused, false, 'a suggestion does not pause anything by itself');

  await p.evaluate(() => document.getElementById('vpBreakGo').click());
  await p.waitForTimeout(300);
  const kept = await p.evaluate(() => ({ up: !!document.getElementById('vpBreak'), paused: document.querySelector('#lpVideo').paused }));
  assert.equal(kept.up, false, 'Keep watching closes the card');
  assert.equal(kept.paused, false, 'and leaves the video playing');

  const early = await drive(168);
  assert.equal(early.up, false, 'the next card does not arrive early (' + JSON.stringify(early) + ')');
  const again = await drive(18);
  assert.equal(again.up, true, 'it arrives again a full stretch later (' + JSON.stringify(again) + ')');

  await p.evaluate(() => document.getElementById('vpBreakPause').click());
  await p.waitForTimeout(300);
  const paused = await p.evaluate(() => ({ up: !!document.getElementById('vpBreak'), paused: document.querySelector('#lpVideo').paused }));
  assert.equal(paused.up, false, 'Pause for a break closes the card');
  assert.equal(paused.paused, true, 'and pauses the file');
  console.log('PASS the break reminder fires at its own minute, suggests rather than pauses, and both answers do what they say');
});
