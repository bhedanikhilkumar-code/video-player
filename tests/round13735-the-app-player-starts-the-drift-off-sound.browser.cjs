// GUARD-BUDGET: 70 s - one boot, one clip, one stop.
// Round 13735 (lane 13): the app's own player starts the drift-off sound the card promises.
//
// The sleep card promises the drift-off sound plays whenever the sleep timer pauses the video. Round 13664 gave that to the
// frame's stop path; the app's own player stops through its own ended listener, and measured on the tip a clip stopped by the
// timer ended in silence - the card said "Stopped at the end of the video (sleep timer)." and the ambient player was not playing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ sleepAfter300: 'rain' })));
  await p.reload();
  await p.waitForTimeout(1500);
  const chosen = await p.evaluate(() => Array.from(document.querySelectorAll('#sleepAfterChips300 button')).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim()));
  assert.deepEqual(chosen, ['Rain'], 'the card shows Rain as the sound after the timer, saw ' + JSON.stringify(chosen));
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  await p.locator('#lpFile').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: bytes });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.loop = false; try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const b = document.getElementById('sleepEndBtn'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); });
  await p.waitForTimeout(400);
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.currentTime = Math.max(0, v.duration - 0.2); try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(3000);
  const stopped = await p.evaluate(() => ({ label: document.getElementById('sleepLabel').textContent.trim(), paused: document.getElementById('lpVideo').paused, amb: !!(window.__vpAmb270 && window.__vpAmb270.playing()), drift: window.__vpDriftTimer9018 || 0 }));
  assert.equal(stopped.label, 'Stopped at the end of the video (sleep timer).', 'the timer stopped the clip, saw ' + JSON.stringify(stopped));
  assert.ok(stopped.amb && stopped.drift, 'the drift-off sound the card promises starts when the app player is stopped by the timer, saw ' + JSON.stringify(stopped));
  console.log('drift-off: the app player starts the sound the card promises');
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
