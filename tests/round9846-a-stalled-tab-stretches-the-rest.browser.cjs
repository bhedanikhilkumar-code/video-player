// Round 9846 (timers lane): the eye rest is the one timer that counts its own ticks (eyeLeft268--, one per second)
// rather than holding an end time, so a stalled tab is its only drift path. Two readings decided which way it drifts.
// First reading, on the tip, with Page.setWebLifecycleState frozen: the overlay was gone after a 30 s freeze with 15 s
// left - but that freeze is a no-op (round 9846's meter: a 100 ms interval counted 10 before it and 40 after three
// seconds of it), so the ticks had simply run on and the reading said nothing about a stall at all.
// This stalls the page for real (debugger paused) for five seconds with fifteen left, then reads the overlay's own
// countdown: it comes back where it froze and counts down one per second, so a stalled tab stretches the rest - the
// missed ticks do not land in a burst, and the rest is never cut short. That is the shape, and it is now pinned.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9846-a-stalled-tab-stretches-the-rest.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, c, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const cdp = await c.newCDPSession(p);

  await boot();
  await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.eyeRest = 20; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);
  const opened = await p.evaluate(() => {
    for (let i = 0; i < 1400; i++) { window.__vpEyeTick268(); const o = document.getElementById('eyeOverlay268'); if (o && !o.hidden) return true; }
    return false;
  });
  assert.equal(opened, true, 'the eye rest opened');

  // the overlay's countdown text is the counter itself - eyePaintOverlay268 writes String(eyeLeft268) every tick - so
  // watching it gives both the reading and the time of each decrement
  await p.evaluate(() => {
    window.__eyePaints = [];
    const el = document.getElementById('eyeOverlay268').querySelector('.eyeSec268');
    new MutationObserver(() => { window.__eyePaints.push({ t: Math.round(performance.now()), v: el.textContent }); })
      .observe(el, { characterData: true, childList: true, subtree: true });
  });
  const read = () => p.evaluate(() => {
    const o = document.getElementById('eyeOverlay268');
    return { hidden: o ? o.hidden : null, sec: o && !o.hidden ? Number(o.querySelector('.eyeSec268').textContent) : null, paused: document.querySelector('#lpVideo').paused };
  });

  await p.waitForTimeout(5200);
  const before = await read();
  assert.equal(before.hidden, false, 'the rest is counting before the stall (' + JSON.stringify(before) + ')');
  assert.ok(before.sec <= 16 && before.sec >= 13, 'and it has run down to about fifteen (' + JSON.stringify(before) + ')');
  assert.equal(before.paused, true, 'with the file held paused under it');

  // five seconds in which the page runs no script at all
  await cdp.send('Debugger.enable');
  await cdp.send('Debugger.pause');
  await new Promise((r) => setTimeout(r, 5000));
  await cdp.send('Debugger.resume');

  const immediately = await read();
  assert.equal(immediately.hidden, false, 'the rest is still up the moment the page runs again (' + JSON.stringify(immediately) + ')');
  assert.ok(immediately.sec >= before.sec - 1, 'and it came back where it froze, not run down by the stalled seconds (' + JSON.stringify({ before, immediately }) + ')');
  assert.equal(immediately.paused, true, 'and the file is still held paused');

  await p.waitForTimeout(1200);
  const oneSecondLater = await read();
  assert.equal(oneSecondLater.hidden, false, 'it is still counting a second later');
  assert.ok(oneSecondLater.sec < immediately.sec, 'and it has counted down, so the ticks resumed (' + JSON.stringify({ immediately, oneSecondLater }) + ')');

  // one per second, not a burst of the missed ticks: a little over two more seconds takes about two more off the count
  await p.waitForTimeout(1600);
  const later = await read();
  assert.equal(later.hidden, false, 'and it is still up (' + JSON.stringify(later) + ')');
  const dropped = immediately.sec - later.sec;
  assert.ok(dropped >= 2 && dropped <= 4, 'it counted down about one per second over the two and a half seconds after the stall, so the missed ticks did not land at once (' + JSON.stringify({ immediately, later }) + ')');

  console.log('PASS a stalled tab stretches the eye rest: it comes back where it froze, then counts down one per second');
});
