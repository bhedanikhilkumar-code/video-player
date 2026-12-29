// Round 10724 (w12, timers lane): when the sleep timer ends it can start a drift-off sound - "Drift-off sound: Rain for
// 30 minutes." - instead of silence. That sentence promises two things: the sound starts when the timer ends, and it
// runs thirty minutes and then stops. Nothing measured either.
// Measured on the tip with a local file playing and the drift-off choice set to rain: the timer's end starts the sound,
// the sentence names it and the thirty minutes, and thirty minutes of the page clock later the sound has stopped.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10724-the-drift-off-sound-runs-its-thirty-minutes.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await boot();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.sleepAfter300 = 'rain';
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  await p.clock.install();
  const ambient = () => p.evaluate(() => !!(window.__vpAmb270 && window.__vpAmb270.playing()));
  const said = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());

  assert.equal(await ambient(), false, 'nothing is playing in the background before the timer');
  await p.evaluate(() => {
    document.getElementById('sleepMinutes').value = '1';
    document.getElementById('sleepStart').click();
  });
  await p.clock.runFor(61000);
  await p.waitForTimeout(200);

  assert.equal(await ambient(), true, 'the timer ending starts the drift-off sound (' + await said() + ')');
  let heard = '';
  for (let i = 0; i < 20; i++) {
    heard = await said();
    if (/Drift-off sound/.test(heard)) break;
    await p.clock.runFor(250);
    await p.waitForTimeout(40);
  }
  assert.match(heard, /Drift-off sound: Rain for 30 minutes\./, 'and says what it started and for how long (' + heard + ')');

  await p.clock.runFor(29 * 60 * 1000);
  assert.equal(await ambient(), true, 'it is still playing at twenty-nine minutes');

  await p.clock.runFor(2 * 60 * 1000);
  assert.equal(await ambient(), false, 'and it has stopped by the thirty-first, which is the thirty minutes it promised');

  console.log('PASS the drift-off sound starts when the timer ends and runs the thirty minutes it promises');
});
