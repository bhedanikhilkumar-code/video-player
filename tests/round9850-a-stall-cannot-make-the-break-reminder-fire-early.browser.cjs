// Round 9850 (timers lane): the break reminder counts active watching, five seconds at a time, and it is the one timer
// here that must NOT be turned into a wall clock. Its tick reads Date.now(), takes min(5, now - last), and adds that -
// so a page that stopped running for half a minute comes back and counts five seconds, not thirty.
// That is the guard: a person who left a tab throttled must not come back to a break card that fired while they were
// gone. Measured here by driving the named tick with a stepped clock - 178 ticks to 14:50, then a thirty-second gap in
// one step, which counts as five and leaves it short of the fifteen minutes; ten more seconds and the card appears, so
// the reminder is late by the stall rather than early, and still arrives.
// The trade is stated plainly: a stall under-counts real watching, so the reminder can arrive up to the stall late. It
// can never arrive early, which is the direction that interrupts someone who was not there.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9850-a-stall-cannot-make-the-break-reminder-fire-early.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-break.v1', '15'));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(900);

  const armed = await p.evaluate(() => ({ card: !!document.getElementById('vpBreak'), playing: !document.querySelector('#lpVideo').paused }));
  assert.equal(armed.playing, true, 'the file is playing, so the watching counts (' + JSON.stringify(armed) + ')');
  assert.equal(armed.card, false, 'and no reminder is up yet');

  // a stepped clock: each tick below is five counted seconds of watching
  await p.evaluate(() => { window.__off = 0; const real = Date.now; Date.now = () => real() + window.__off; });
  const drive = (steps, seconds) => p.evaluate(({ steps, seconds }) => {
    for (let i = 0; i < steps; i++) { window.__off += seconds * 1000; window.__vpBreakTick(); }
    return { card: !!document.getElementById('vpBreak'), off: window.__off };
  }, { steps, seconds });

  const near = await drive(178, 5);
  assert.equal(near.card, false, 'fourteen minutes fifty of watching is not yet the fifteen it promises (' + JSON.stringify(near) + ')');

  // the stall: half a minute passes in one gap, and the tick counts five of it
  const afterStall = await drive(1, 30);
  assert.equal(afterStall.card, false, 'a thirty-second gap does not jump the reminder to its fifteen minutes (' + JSON.stringify(afterStall) + ')');

  // and it still arrives when its own counted time is reached
  const arrived = await drive(2, 5);
  assert.equal(arrived.card, true, 'ten more counted seconds bring it up (' + JSON.stringify(arrived) + ')');
  const card = await p.evaluate(() => { const c = document.getElementById('vpBreak'); return { h3: c ? c.querySelector('h3').textContent : null, paused: document.querySelector('#lpVideo').paused }; });
  assert.match(card.h3 || '', /Time for a short break\?/, 'and it is the reminder card (' + JSON.stringify(card) + ')');

  console.log('PASS a stall cannot make the break reminder fire early: a thirty-second gap counts five, and the card still arrives on its own count');
});
