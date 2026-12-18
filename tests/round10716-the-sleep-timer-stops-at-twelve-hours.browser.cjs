// Round 10716 (w12, timers lane): the sleep timer's "+10 min" has a ceiling - the app refuses to run a timer past twelve
// hours and says "The timer can't run longer than 12 hours." - because the custom minutes box enforces the same limit and
// an uncapped chip once reached "Pauses in 13:50:00" after eighty taps. Nothing measured the ceiling from the chip.
// Measured on the tip with a stored end eleven hours and fifty-five minutes out: tapping "+10 min" refuses, says the
// sentence, and the timer keeps the end it had; with an end eleven hours and forty-five minutes out the same tap is
// accepted and the label gains its ten minutes.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10716-the-sleep-timer-stops-at-twelve-hours.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    const secs = (label) => {
      const m = /Pauses in (\d+):(\d\d)/.exec(String(label || ''));
      return m ? Number(m[1]) * 60 + Number(m[2]) : null;
    };
    const label = () => p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent || '');
    const said = () => p.evaluate(() => {
      const t = document.getElementById('vpToast');
      return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });

    await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + (11 * 60 + 55) * 60000)));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    const before = await label();
    assert.ok(secs(before) !== null && secs(before) >= 11 * 60 + 50, 'the timer is running near the ceiling (' + before + ')');

    await p.evaluate(() => document.getElementById('sleepExtend').click());
    await p.waitForTimeout(600);
    assert.equal(await said(), "The timer can't run longer than 12 hours.", 'tapping +10 min past the ceiling says why (' + await said() + ')');
    const afterRefused = await label();
    assert.ok(Math.abs(secs(afterRefused) - secs(before)) <= 1, 'and the timer keeps the end it had (' + before + ' -> ' + afterRefused + ')');

    await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + (11 * 60 + 45) * 60000)));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    const beforeFits = await label();
    await p.evaluate(() => document.getElementById('sleepExtend').click());
    await p.waitForTimeout(600);
    const afterFits = await label();
    assert.ok(secs(afterFits) - secs(beforeFits) >= 9 && secs(afterFits) - secs(beforeFits) <= 11,
      'and ten minutes below the ceiling the tap adds its ten minutes (' + beforeFits + ' -> ' + afterFits + ')');

    console.log('PASS the sleep timer stops at twelve hours, and +10 min is accepted below the ceiling');
  });
})();
