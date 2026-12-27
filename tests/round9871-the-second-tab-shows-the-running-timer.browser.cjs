// Round 9871 (timers lane): one claim - the tab that did not arm the sleep timer shows the running timer, with the same
// number as the tab that did. Before the fix it said "Off" while the other counted down: the app knew a timer was
// running and did not say so in the tab the person was looking at. The adoption paints from the stored end, so the two
// numbers cannot drift apart. Round 9870 owns the hand-off (the arming tab fires it, the other stops); the rest of the
// adoption's claims live in the follow-up test-only round.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9871-the-second-tab-shows-the-running-timer.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

const secs = (label) => {
  const m = /Pauses in (\d+):(\d\d)/.exec(String(label || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

run(async ({ p, c, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 12000)));
  await p.reload({ waitUntil: 'domcontentloaded' });
  const p2 = await c.newPage();
  await p2.setViewportSize({ width: 390, height: 844 });
  await p2.goto(p.url());
  await Promise.all([
    p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 }),
    p2.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 }),
  ]);

  const read = (pg) => pg.evaluate(() => ({
    label: (document.getElementById('sleepLabel') || {}).textContent,
    store: localStorage.getItem('vp-sleep-end.v1'),
  }));
  const armed = { a: await read(p), b: await read(p2) };
  assert.ok(secs(armed.a.label) >= 1, 'tab A is counting the timer (' + JSON.stringify(armed.a) + ')');
  assert.ok(secs(armed.b.label) >= 1, 'and tab B shows the same timer instead of Off (' + JSON.stringify(armed.b) + ')');
  assert.ok(Math.abs(secs(armed.a.label) - secs(armed.b.label)) <= 1, 'and the two numbers agree, painted from one end (' + JSON.stringify(armed) + ')');

  console.log('PASS the second tab shows the running timer and agrees with the first');
});
