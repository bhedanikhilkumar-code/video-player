// Run with: node tests/round9885-lane13-a-video-opened-under-the-song-surface-puts-it-away.browser.cjs
//
// Round 9885 (lane 13): opening a video while the song surface is up puts the surface away.
//
// The surface asks "does the open file have a picture?" only when the full screen changes. Measured: with a song in full
// screen and the surface up, opening a video file in the same player left the surface on - the note glyph, the video's
// own file name, and the video hidden underneath it, in full screen.
const assert = require('node:assert/strict');
const wav = require('./round799-sqrt-fixture.cjs');
const video = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(wav());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => document.getElementById('lpAudioFs').classList.contains('on')), true, 'the song surface is up');

  // the person opens a video in the same player, without leaving full screen
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.videoWidth > 0; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(1000);

  const s = await p.evaluate(() => {
    const b = document.getElementById('lpAudioFs');
    const v = document.getElementById('lpVideo');
    const r = v.getBoundingClientRect();
    return { on: b.classList.contains('on'), full: document.fullscreenElement ? document.fullscreenElement.id : null, vw: Math.round(r.width), vh: Math.round(r.height), name: document.getElementById('lpAudioFsName').textContent };
  });
  assert.equal(s.full, 'lpFullWrap', 'still the same full screen');
  assert.equal(s.on, false, 'the song surface is gone, so the video is not covered by a song panel');
  assert.ok(s.vw >= 600, 'and the video is the thing on the screen: ' + s.vw + 'x' + s.vh);

  assert.deepEqual(errors, []);
  console.log('PASS opening a video under the song surface puts the surface away and leaves the video on the screen.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
