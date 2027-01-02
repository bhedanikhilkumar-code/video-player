// Run with: node tests/round11757-lane13-the-pip-chip-does-not-float-the-file-a-link-replaced.browser.cjs
//
// Round 11757 (lane 13): after a link takes the player over, the PiP chip does not float the local file it replaced.
//
// Measured at the unfixed tip: a local video playing, a link opened - the card read the link's title and the local file
// was paused - and a press on the PiP chip put that paused local file in the floating window, so the operating system
// showed one video while the app played another. Round 11753 settled the same collision the other way round, closing
// the window when a link took over; this is the press that opened it again.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
const fake = require('./fake-saved-video.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(700);

  // A link takes the player over.
  await fake({ p, duration: 60, start: 0, id: 'dQw4w9WgXcQ' });
  await p.waitForTimeout(2500);
  const replaced = await p.evaluate(() => ({
    card: navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null,
    localPaused: document.getElementById('lpVideo').paused,
    chipHidden: document.getElementById('lpPip').hidden
  }));
  assert.equal(replaced.card, 'fixture video', 'the link is what the app is playing: ' + replaced.card);
  assert.equal(replaced.localPaused, true, 'the local file it replaced is paused');

  // The press must not float the file nobody is watching; it says why.
  assert.equal(replaced.chipHidden, false, 'the chip is still there to answer');
  await p.evaluate(() => document.getElementById('lpPip').click());
  await p.waitForTimeout(900);
  const pressed = await p.evaluate(() => ({
    inPip: !!document.pictureInPictureElement,
    chip: document.getElementById('lpPip').textContent,
    card: navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null
  }));
  assert.equal(pressed.inPip, false, 'nothing was floated for a link that cannot be floated');
  assert.equal(pressed.chip, 'PiP is for local files', 'and the chip says what PiP needs instead: ' + pressed.chip);
  assert.equal(pressed.card, 'fixture video', 'the app is still playing the link');

  // And the chip still floats a local file the moment one is playing again.
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(900);
  await p.evaluate(() => document.getElementById('lpPip').click());
  await p.waitForFunction(() => !!document.pictureInPictureElement, null, { timeout: 10000 });
  const floated = await p.evaluate(() => ({ inPip: !!document.pictureInPictureElement, chip: document.getElementById('lpPip').textContent }));
  assert.equal(floated.inPip, true, 'a playing local file still floats on the same chip');
  assert.equal(floated.chip, 'Exit PiP', 'and the chip turns into the way out: ' + floated.chip);

  assert.deepEqual(errors, []);
  console.log('PASS the PiP chip answers instead of floating the local file a link replaced, and floats the local file again when it plays.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
