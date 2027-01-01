// Round 10763 (w12): both rest cards pause the file in front of you and leave the second video playing.
//
// The app can play two videos at once - the compare card's reference video beside the main one - and it knows it: the sleep
// timer stops the reference too (round 445's own guard), and the rest card captures it in the snapshot it resumes from. What
// neither rest path does is pause it. "Take a break" pauses the file and the YouTube frame, and the reference keeps playing
// under a card whose sentence is "Rest a little - the video waits paused."; the break reminder's "Pause for a break" does the
// same. The person asked for a rest and one of the two videos talks through it.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick, files }) => {
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-break.v1', '15'));
  await boot();
  // a YouTube link puts the player on screen, where the rest controls live; the harness answers the frame
  await p.locator('#linkInput').fill('https://youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await pick(files.slice(0, 1));
  // the second player the app can run: the compare card's reference video
  await p.locator('#localCompare445').evaluate((e) => { e.open = true; });
  await p.locator('#lcFile445').setInputFiles(files[1]);
  await p.waitForFunction(() => document.querySelector('#lcVideo445').readyState >= 2);
  await p.locator('#lcVideo445').evaluate((v) => { v.volume = 0; return v.play(); });
  await p.locator('#lpVideo').evaluate((v) => { v.volume = 0; return v.play(); });
  await p.waitForTimeout(600);
  const refPaused = () => p.locator('#lcVideo445').evaluate((v) => v.paused);
  const mainPaused = () => p.locator('#lpVideo').evaluate((v) => v.paused);
  assert.equal(await refPaused(), false, 'the reference video is playing before the break');
  assert.equal(await mainPaused(), false, 'and so is the file');

  // the timed break
  await p.locator('#takeBreakBtn301').click();
  await p.waitForTimeout(400);
  await p.fill('.vp-ask-in', '1');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(900);
  assert.equal(await mainPaused(), true, 'the break pauses the file it found playing');
  assert.equal(await refPaused(), true, 'and the reference video beside it, which is playback the app started too');

  // "I'm back" is the person asking for both back
  await p.locator('#takeBreakBack301').click();
  await p.waitForTimeout(900);
  assert.equal(await mainPaused(), false, 'and "I\'m back" starts the file again');
  assert.equal(await refPaused(), false, 'and the reference with it');

  // the break reminder's own Pause for a break, fifteen minutes of watching later
  await p.evaluate(() => {
    const real = Date.now; let t = real();
    Date.now = () => t;
    try { for (let i = 0; i < 200; i++) { t += 5000; window.__vpBreakTick(); } } finally { Date.now = real; }
  });
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => !!document.getElementById('vpBreak')), true, 'fifteen minutes of watching brings the reminder');
  assert.equal(await refPaused(), false, 'the reference is playing when the reminder arrives');
  await p.locator('#vpBreakPause').click();
  await p.waitForTimeout(500);
  assert.equal(await mainPaused(), true, 'Pause for a break pauses the file');
  assert.equal(await refPaused(), true, 'and the reference video too');

  console.log('PASS: both rest paths pause the reference video as well as the file, and "I\'m back" starts them both again.');
}).catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
