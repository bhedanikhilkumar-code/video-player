// Run with: node tests/round11754-lane13-auto-pip-does-not-promise-a-window-for-a-song.browser.cjs
//
// Round 11754 (lane 13): with a song playing, the Auto PiP chip says what will happen instead of promising a window.
//
// Round 9805 correctly arms automatic picture-in-picture only for a file with a picture, because an audio file cannot be
// floated. The chip was not told: measured with an audio file playing, the chip read "Auto PiP: on" with its title
// promising that switching tabs opens a floating window, while the action was not armed at all. A control that says it is
// on and promises a window that cannot open is a false claim about the file being played.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
const wav = require('./round799-sqrt-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();

  const chip = () => p.evaluate(() => ({
    text: document.getElementById('lpAutoPipBtn539').textContent,
    title: document.getElementById('lpAutoPipBtn539').title
  }));

  // a song: no picture, so nothing can float for it
  await p.locator('#lpFile').setInputFiles(wav());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(1000);
  await p.evaluate(() => document.getElementById('lpAutoPipBtn539').click());
  await p.waitForTimeout(800);

  const song = await chip();
  assert.match(song.text, /Auto PiP: on/, 'the setting is on: ' + song.text);
  assert.match(song.title, /needs a video with a picture/, 'and the chip says what it needs for this file: ' + song.title);
  assert.doesNotMatch(song.title, /opens it in a small floating window/, 'it no longer promises a window for a song');

  // a video: the promise is true again
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.videoWidth > 0; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(1200);
  const vid = await chip();
  assert.match(vid.title, /opens it in a small floating window/, 'with a video open the promise is back: ' + vid.title);

  assert.deepEqual(errors, []);
  console.log('PASS with a song playing the Auto PiP chip names the picture it needs, and promises the window again for a video.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
