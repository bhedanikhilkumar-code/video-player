// Round 10764 (w12): the eye rest pauses the file in front of you and leaves the second video playing.
//
// Round 8820 gave the eye break the local file ("the break pauses whichever player is running - a local file was left
// playing behind the overlay"), and the overlay's own sentence is "Look at something far away for 20 seconds. The video
// continues by itself." This app can also play the compare card's reference video beside the file, and the eye break does
// not pause it: the person looks away for the twenty seconds they were asked for while one of the two videos keeps talking.
// It is the same hole round 10763 closed in the two rest cards, in the third control that pauses playback for a rest.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick, files }) => {
  const refPaused = () => p.locator('#lcVideo445').evaluate((v) => v.paused);
  const mainPaused = () => p.locator('#lpVideo').evaluate((v) => v.paused);
  const overlayUp = () => p.evaluate(() => { const o = document.getElementById('eyeOverlay268'); return !!(o && !o.hidden); });
  const drive = (ticks) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.__vpEyeTick268(); }, ticks);

  await boot();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.eyeRest = 20; pr.lang = 'en';
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await boot();
  await pick(files.slice(0, 1));
  await p.locator('#localCompare445').evaluate((e) => { e.open = true; });
  await p.locator('#lcFile445').setInputFiles(files[1]);
  await p.waitForFunction(() => document.querySelector('#lcVideo445').readyState >= 2);
  await p.locator('#lcVideo445').evaluate((v) => { v.volume = 0; return v.play(); });
  await p.locator('#lpVideo').evaluate((v) => { v.volume = 0; return v.play(); });
  await p.waitForTimeout(600);
  assert.equal(await refPaused(), false, 'the reference video is playing before the rest');
  assert.equal(await mainPaused(), false, 'and so is the file');

  // twenty minutes of watching
  await drive(1210);
  await p.waitForTimeout(400);
  assert.equal(await overlayUp(), true, 'twenty minutes of watching brings the rest overlay');
  assert.equal(await mainPaused(), true, 'and the file it found playing is paused');
  assert.equal(await refPaused(), true, 'and the reference video beside it, which is playback the app started too');

  // "Skip rest" is the person asking for both back
  await p.locator('.eyeSkip268').click();
  await p.waitForTimeout(800);
  assert.equal(await overlayUp(), false, 'the rest closes on Skip rest');
  assert.equal(await mainPaused(), false, 'and the file carries on');
  assert.equal(await refPaused(), false, 'and the reference with it');

  // "Keep it paused" leaves both stopped, which is what that answer means
  await drive(1210);
  await p.waitForTimeout(400);
  assert.equal(await overlayUp(), true, 'the next twenty minutes brings the rest again');
  await p.locator('.eyeStay268').click();
  await p.waitForTimeout(600);
  assert.equal(await mainPaused(), true, 'Keep it paused leaves the file paused');
  assert.equal(await refPaused(), true, 'and the reference paused');

  console.log('PASS: the eye rest pauses the reference video with the file, gives both back on Skip rest, and leaves both stopped on Keep it paused.');
}).catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
