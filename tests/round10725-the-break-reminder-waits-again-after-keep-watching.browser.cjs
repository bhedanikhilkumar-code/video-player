// Round 10725 (w12, timers lane): the break reminder's card offers "Keep watching", and the interval it counts is
// active watching. Dismissing the card has to put the count back to zero and ask again only after another full
// interval - a card that comes back a minute later is a nag, and one that never comes back is a setting that stopped
// working. Nothing measured the second ask.
// Measured on the tip with a local file playing and the reminder at fifteen minutes: the card comes up at fifteen
// minutes of watching, "Keep watching" takes it away, it is still away fourteen minutes later, and it is back at
// sixteen.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10725-the-break-reminder-waits-again-after-keep-watching.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await boot();
  await p.evaluate(() => { try { localStorage.setItem('vp-break.v1', '15'); } catch (e) {} });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);
  await p.clock.install();

  const card = () => p.evaluate(() => {
    const c = document.getElementById('vpBreak');
    return c ? { up: true, head: (c.querySelector('h3') || {}).textContent || '' } : { up: false };
  });

  // the reminder's own tick is a five-second interval created at page load, before the clock went in, so the guard
  // drives the tick itself and lets the clock carry the time it reads
  const watch = async (ms) => {
    for (let done = 0; done < ms; done += 5000) {
      await p.clock.runFor(5000);
      await p.evaluate(() => window.__vpBreakTick());
    }
  };
  await watch(15 * 60 * 1000 + 5000);
  const first = await card();
  assert.equal(first.up, true, 'the card comes up after fifteen minutes of watching (' + JSON.stringify(first) + ')');
  assert.match(first.head, /Time for a short break/, 'and it asks (' + first.head + ')');

  await p.evaluate(() => document.getElementById('vpBreakGo').click());
  await p.waitForTimeout(200);
  assert.equal((await card()).up, false, 'Keep watching takes it away');

  await watch(14 * 60 * 1000);
  assert.equal((await card()).up, false, 'and it stays away for the next fourteen minutes');

  await watch(2 * 60 * 1000);
  assert.equal((await card()).up, true, 'and asks again once another full interval has gone by');

  console.log('PASS the break reminder waits a full interval after Keep watching');
});
