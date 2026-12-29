// Round 9851 (timers lane): the ?sleep= link - the bedtime bookmark. The app's own comment promises three things: whole
// minutes 1-720 only, a timer started when the page opens, and it never replaces a timer that is already running.
// None of it had a guard. Measured on the tip: ?sleep=1 opens on "Pauses in 0:57", a second load with ?sleep=45 leaves
// that same end in the store and the label under a minute, and ?sleep=abc arms nothing at all ("Off", no store).
// Nothing was false; this is the guard for a promise a person meets through a home-screen shortcut.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9851-the-sleep-link-arms-and-never-replaces.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, origin }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const open = async (query) => {
    await p.goto(origin + '/' + query);
    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
    await p.waitForTimeout(400);
    return p.evaluate(() => ({ label: (document.getElementById('sleepLabel') || {}).textContent, store: localStorage.getItem('vp-sleep-end.v1'), now: Date.now() }));
  };

  const armed = await open('?sleep=1');
  assert.match(armed.label || '', /^Pauses in 0:5\d/, 'the link armed a one-minute timer (' + JSON.stringify(armed) + ')');
  const end = Number(armed.store);
  assert.ok(end > armed.now + 45000 && end < armed.now + 65000, 'and the end it stored is about a minute away (' + JSON.stringify(armed) + ')');

  const second = await open('?sleep=45');
  assert.equal(second.store, armed.store, 'a second open leaves the running timer alone (' + JSON.stringify({ armed, second }) + ')');
  assert.match(second.label || '', /^Pauses in 0:\d\d/, 'and the label is still counting the minute, not forty-five (' + second.label + ')');

  await p.evaluate(() => localStorage.removeItem('vp-sleep-end.v1'));
  const junk = await open('?sleep=abc');
  assert.equal(junk.store, null, 'a link that is not a number arms no timer (' + JSON.stringify(junk) + ')');
  assert.equal(junk.label, 'Off', 'and the card says Off (' + junk.label + ')');

  console.log('PASS the sleep link arms a timer, never replaces a running one, and ignores anything that is not a whole minute');
});
