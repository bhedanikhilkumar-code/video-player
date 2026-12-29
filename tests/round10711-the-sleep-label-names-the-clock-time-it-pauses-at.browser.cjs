// Round 10711 (w12, timers lane): the sleep label carries a time in brackets - "Pauses in 0:52 (12:26 PM)" - and that is the
// number a person plans around: it says when the video will stop, on their own clock. Fourteen tests read the countdown
// and none reads the time in the brackets, so nothing checked that it is the same moment the timer will actually fire.
// Measured on the tip with a stored end ninety seconds out: the label names the local clock time of that end, to the
// minute, which is the moment the timer pauses at.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10711-the-sleep-label-names-the-clock-time-it-pauses-at.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    const end = Date.now() + 90000;
    await p.evaluate((e) => { localStorage.setItem('vp-sleep-end.v1', String(e)); }, end);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);

    const label = await p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent || '');
    const m = /\((\d{1,2}):(\d\d)\s*([AP]M)\)/.exec(label);
    assert.ok(m, 'the label names a clock time beside the countdown (' + label + ')');
    const said = (Number(m[1]) % 12) + (m[3] === 'PM' ? 12 : 0);
    const want = new Date(end);
    assert.equal(said, want.getHours(), 'the hour it names is the hour the timer ends (' + label + ' vs ' + want.getHours() + ':' + want.getMinutes() + ')');
    assert.ok(Math.abs(Number(m[2]) - want.getMinutes()) <= 1, 'and the minute is that minute, to the minute (' + label + ' vs ' + want.getHours() + ':' + want.getMinutes() + ')');

    console.log('PASS the sleep label names the clock time the timer will pause at');
  });
})();
