// Round 10709 (w12, timers lane): the eye rest row offers Off, and Off has to mean the break never comes - not "comes less
// often". The setting is read on every tick, so a tick that opens the overlay while the setting is 0 would be the app
// interrupting a video the person asked it not to interrupt.
// Measured on the tip with a local file playing, the setting at Off and the rest's own tick driven 1400 times: the overlay
// never opens.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10709-the-eye-rest-off-means-never.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.eyeRest = 0;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  const result = await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    let opened = false;
    for (let i = 0; i < 1400; i++) { window.__vpEyeTick268(); const o = document.getElementById('eyeOverlay268'); if (o && !o.hidden) { opened = true; break; } }
    return { opened: opened, playing: !v.paused };
  });
  assert.equal(result.playing, true, 'the file is playing while the ticks run (' + JSON.stringify(result) + ')');
  assert.equal(result.opened, false, 'and the rest never opens while it is set to Off (' + JSON.stringify(result) + ')');

  console.log('PASS the eye rest set to Off never opens, however long the video plays');
});
