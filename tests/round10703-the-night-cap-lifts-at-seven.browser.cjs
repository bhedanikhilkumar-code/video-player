// Round 10703 (w12, timers lane): the night volume promise has a time in it - "volume capped at {n}% until 7 am" - and the
// app keeps that promise with a 30 second tick rather than by asking at the moment the volume is used. Nothing measured the
// edge: that at seven the cap lifts by itself, without a tap, a reload or a volume change.
// Measured on the tip with the page clock set to 06:59:40 and the cap at 30% over a normal 80%: the volume label reads
// "30% (night cap)", and after the clock passes seven the app says "Night volume is off - back to your normal volume."
// and the label goes back to 80%.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10703-the-night-cap-lifts-at-seven.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.clock.install({ time: new Date('2026-12-17T06:59:40+05:30') });
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.nightVol = 30; pr.volume = 80;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.clock.runFor(2000);
    await p.waitForFunction(() => window.__vpNightPaint8477 && window.__vpNightCap8477, null, { timeout: 30000 });

    const label = () => p.evaluate(() => {
      const el = document.getElementById('volLabel');
      return el ? el.textContent.trim() : null;
    });
    const said = () => p.evaluate(() => {
      const t = document.getElementById('vpToast');
      return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });

    await p.evaluate(() => window.__vpNightPaint8477());
    assert.equal(await p.evaluate(() => window.__vpNightCap8477()), 30, 'the cap is on at 06:59:40');
    assert.match(String(await label()), /30%/, 'and the volume label says so (' + await label() + ')');

    await p.clock.runFor(45000);
    await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => window.__vpNightCap8477()), 0, 'the cap is off after seven, without anyone touching the app');
    assert.match(String(await label()), /^80%$/, 'and the label is back to the normal volume (' + await label() + ')');
    assert.equal(await said(), 'Night volume is off - back to your normal volume.', 'and the app says why the sound came back (' + await said() + ')');

    console.log('PASS the night cap lifts by itself at seven, and the app says so');
  });
})();
