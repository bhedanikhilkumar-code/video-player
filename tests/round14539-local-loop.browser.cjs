// Round 14539 (w15): the Loop chip only ever told the YouTube player to loop. prefs.loop is read in the iframe's state handler and
// nowhere else, so with a device file the chip said "Loop on" and the video stopped at the end - measured on a 60 s file: chip
// pressed, played to the end, ended at 60 s, paused, prefs.loop true. The local video honours the chip now.
// The guard drives the app's own play control, seeks to half a second before the end, and asserts the file is playing again near
// the start rather than ended at the end.
const assert = require('node:assert');
require('./local-fixture.cjs')();  // round 14633: the /tmp fixture this guard names, written if missing
const harness = require('./round538-harness.cjs');
const FIXTURE = '/tmp/fixture60.mp4';
harness(async ({ p, c, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  await p.locator('#lpFile').setInputFiles(FIXTURE);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  const out = await p.evaluate(async () => {
    const v = window.lpVideo;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const loopBtn = document.getElementById('loopBtn');
    loopBtn.click();
    await wait(150);
    const chip = { pressed: loopBtn.getAttribute('aria-pressed'), pref: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').loop };
    const pp = document.getElementById('lpPlayPauseBtn');
    if (pp) { pp.click(); await wait(300); }
    v.currentTime = v.duration - 0.5;
    await wait(2200);
    const after = { t: Math.round(v.currentTime * 10) / 10, ended: v.ended, paused: v.paused, duration: Math.round(v.duration) };
    v.pause();
    return { chip, after };
  });
  assert.strictEqual(out.chip.pressed, 'true', 'the Loop chip did not turn on');
  assert.strictEqual(out.chip.pref, true, 'the loop preference was not saved');
  assert.ok(out.after.t < 10, 'the file did not start again: it is at ' + out.after.t + ' s of ' + out.after.duration);
  assert.strictEqual(out.after.ended, false, 'the file ended instead of looping');
  assert.strictEqual(out.after.paused, false, 'the file is paused instead of playing again');
  console.log('PASS round14539: with the Loop chip on, a ' + out.after.duration + ' s device file restarted at ' + out.after.t + ' s and is playing (not ended, not paused)');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
