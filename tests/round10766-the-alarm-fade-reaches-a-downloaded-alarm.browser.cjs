// Round 10766 (w12): the alarm's fade-in and its ring volume never reached a downloaded alarm.
//
// The setting's own sentence is "The alarm starts soft and rises to the ring volume over this long", with Off, 1 min and 3
// min. Two things stop it working for a device file. The ring volume only ever goes to the YouTube frame
// (__vpAlarmVol295 does send("setVolume", [a.vol]) and nothing else), so a downloaded alarm never receives the volume the
// person chose. And the fade wrapper's step gate reads the html class vp-playing - the YouTube-only class - so with a local
// alarm its first tick takes the "playback stopped" branch, clears the timer, and the target is never sent.
//
// What the person gets: a fade-in set, a ring volume set, and a downloaded alarm that plays at whatever the evening volume
// happened to be - no fade, and not the volume they chose. An alarm that does not do the one thing it is for.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick, files }) => {
  const localVol = () => p.locator('#lpVideo').evaluate((v) => Math.round(v.volume * 100));
  const setPrefs = (patch) => p.evaluate((p2) => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    Object.assign(pr, p2);
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  }, patch);

  await boot();
  await setPrefs({
    lang: 'en', volume: 50,
    alarm290: { on: true, hh: 7, mm: 0, vol: 80, fade: 60, src: '', skip: '', last: '', days: [] },
  });
  await boot();
  await pick([files[0]]);
  await p.locator('#lpVideo').evaluate((v) => { v.volume = 0.5; return v.play(); });
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && !v.paused && v.readyState >= 2; }, null, { timeout: 8000 });
  await p.waitForTimeout(400);
  assert.equal(await localVol(), 50, 'the downloaded file is ringing at the evening volume before the alarm');

  // the alarm rings: a one minute fade-in up to a ring volume of 80
  await p.evaluate(() => window.__vpAlarmRing295());
  await p.waitForTimeout(600);
  const start = await localVol();
  assert.equal(start, 20, 'the ring starts soft, at the 20% the fade-in names, instead of the evening volume: ' + start);

  // one step of the rise, twelve seconds in for a one minute fade in five steps
  await p.waitForTimeout(12500);
  const stepped = await localVol();
  assert.ok(stepped > start && stepped < 80, 'and it is on its way up, not stuck at the soft start: ' + stepped);

  // the ring ends: the evening volume comes back, or the alarm has left the person's volume where the ring put it
  await p.evaluate(() => window.__vpStateFx(0));
  await p.waitForTimeout(600);
  assert.equal(await localVol(), 50, 'and when the ring ends the evening volume is back: ' + (await localVol()));

  console.log('PASS: a downloaded alarm starts soft, rises on the fade-in, and gives the evening volume back when the ring ends.');
}).catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
