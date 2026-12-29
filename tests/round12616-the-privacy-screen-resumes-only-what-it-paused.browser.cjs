// Run with: node tests/round12616-the-privacy-screen-resumes-only-what-it-paused.browser.cjs
//
// Round 12616 (lane 11, the settings sentences). The Privacy screen says: "Covers the whole page with a plain dark screen
// and pauses the video. Tap the screen or press the ` key to bring it back. The video resumes only if this paused it."
//
// A pin, test-only, of both halves: showing it pauses a playing video and covering the page, and bringing it back resumes
// that video - while a video the person had already paused stays paused when the screen comes back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
  await p.waitForTimeout(2500);
  const frame = await fake.playerFrame(p);
  await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
  await p.waitForTimeout(800);

  const count = async (fn) => (await fake.commands(p)).filter((c) => c.func === fn).length;

  // Playing: the screen pauses it, and brings it back when tapped.
  const before = { pause: await count('pauseVideo'), play: await count('playVideo') };
  await p.evaluate(() => document.getElementById('privBtn269').click());
  await p.waitForTimeout(900);
  assert.ok(await p.evaluate(() => !!document.getElementById('privOv269')), 'the screen covers the page');
  assert.ok(await count('pauseVideo') > before.pause, 'and pauses the playing video');

  await p.evaluate(() => { const ov = document.getElementById('privOv269'); if (ov) ov.click(); });
  await p.waitForTimeout(900);
  assert.ok(!(await p.evaluate(() => !!document.getElementById('privOv269'))), 'tapping brings the page back');
  assert.ok(await count('playVideo') > before.play, 'and resumes the video it paused');

  // Paused by the person: the screen must not start it.
  await p.evaluate(() => document.getElementById('playBtn').click());
  await p.waitForTimeout(700);
  const before2 = { play: await count('playVideo') };
  await p.evaluate(() => document.getElementById('privBtn269').click());
  await p.waitForTimeout(700);
  await p.evaluate(() => { const ov = document.getElementById('privOv269'); if (ov) ov.click(); });
  await p.waitForTimeout(900);
  assert.equal(await count('playVideo'), before2.play,
    'a video the person had paused is not started by the screen coming back');

  assert.deepEqual(errors, []);
  console.log('round12616: the privacy screen pauses what is playing and resumes only that');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
