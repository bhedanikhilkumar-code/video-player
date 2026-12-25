// Run with: node tests/round11752-lane13-an-audio-file-closes-the-floating-window-it-cannot-belong-to.browser.cjs
//
// Round 11752 (lane 13): loading an audio file while a video floats closes the floating window.
//
// The PiP chip is hidden for a file with no picture, because an audio file cannot be floated (round 9805). A window opened
// for the video before it stayed open: measured, a video in PiP then an audio file loaded into the same element left
// pictureInPictureElement set, the chip hidden, and its label still reading "Exit PiP" underneath - a floating window over
// a file the app says cannot float, with the only control that closes it hidden.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
const wav = require('./round799-sqrt-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(600);
  await p.evaluate(() => document.getElementById('lpPip').click());
  await p.waitForFunction(() => !!document.pictureInPictureElement, null, { timeout: 10000 });
  assert.equal(await p.evaluate(() => document.getElementById('lpPip').textContent), 'Exit PiP', 'the video is floating');

  // an audio file takes the same element
  await p.locator('#lpFile').setInputFiles(wav());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.waitForTimeout(1500);

  const s = await p.evaluate(() => ({
    inPip: !!document.pictureInPictureElement,
    chipHidden: document.getElementById('lpPip').hidden
  }));
  assert.equal(s.inPip, false, 'the floating window closed, because this file cannot belong to it');
  assert.equal(s.chipHidden, true, 'and the chip stays hidden for a file with no picture');

  assert.deepEqual(errors, []);
  console.log('PASS an audio file closes the floating window that belonged to the video before it.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
