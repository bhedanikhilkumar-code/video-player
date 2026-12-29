// Run with: node tests/round12695-coming-back-resumes-only-what-it-paused.browser.cjs
//
// Round 12695 (lane 11, the settings sentences). The Auto-pause pair says: "Pause when I leave this tab" and
// "Resume when I come back". Coming back is a promise about the video you were watching, not about the player.
// Measured before the fix: with a local file playing and the YouTube player loaded but paused, leaving the tab
// paused the file and coming back resumed it - and also sent playVideo to the YouTube player, starting a video
// that was never playing. Both halves are held here: what leaving paused is what coming back resumes.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, autoPause: true, autoResume: true }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  const count = async (fn) => (await fake.commands(p)).filter((c) => c.func === fn).length;
  const hide = () => p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  const show = () => p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  const lpPaused = () => p.evaluate(() => document.querySelector('#lpVideo').paused);

  // The honest half: a YouTube video that is playing is paused by leaving and resumed by coming back.
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
  await p.waitForTimeout(2500);
  const frame = await fake.playerFrame(p);
  await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
  await p.waitForTimeout(800);
  let b = { pause: await count('pauseVideo'), play: await count('playVideo') };
  await hide();
  await p.waitForTimeout(600);
  assert.ok(await count('pauseVideo') > b.pause, 'leaving the tab pauses the YouTube video that was playing');
  await show();
  await p.waitForTimeout(800);
  assert.ok(await count('playVideo') > b.play, 'and coming back resumes it');

  // The half that was false: a local file is playing, the YouTube player is loaded but paused.
  await p.locator('#lpFile').setInputFiles(require('./round548-fixture.cjs')());
  await p.waitForFunction(() => Number.isFinite(document.querySelector('#lpVideo').duration), null, { timeout: 20000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(900);
  assert.equal(await lpPaused(), false, 'the local file is playing');
  b = { pause: await count('pauseVideo'), play: await count('playVideo') };
  await hide();
  await p.waitForTimeout(700);
  assert.equal(await lpPaused(), true, 'leaving the tab pauses the local file that was playing');
  await show();
  await p.waitForTimeout(900);
  assert.equal(await lpPaused(), false, 'coming back resumes the local file');
  assert.equal(await count('playVideo'), b.play, 'and does not start the YouTube video, which was never playing');

  // A file the person had paused themselves is not started by coming back.
  await p.evaluate(() => document.querySelector('#lpVideo').pause());
  await p.waitForTimeout(400);
  b = { play: await count('playVideo') };
  await hide();
  await p.waitForTimeout(400);
  await show();
  await p.waitForTimeout(700);
  assert.equal(await lpPaused(), true, 'a file the person had paused stays paused when they come back');
  assert.equal(await count('playVideo'), b.play, 'and the YouTube player is not started either');

  assert.deepEqual(errors, []);
  console.log('round12695: coming back resumes only the video that leaving paused');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
