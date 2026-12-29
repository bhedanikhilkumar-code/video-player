// GUARD-BUDGET: 80 s - one boot, one clip, one stop and one resume.
// Round 13738 (lane 13): resuming playback stops the drift-off sound.
//
// The card's "Keep watching" chip stops the drift-off sound when it resumes playback - the sound is for drifting off, not for
// watching - but the player's own Play did not. Measured on the tip: the clip stopped by the sleep timer with rain playing, then
// play pressed, and the rain kept falling over the video. Same stop, whichever control resumed it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ sleepAfter300: 'rain' })));
  await p.reload();
  await p.waitForTimeout(1500);
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  await p.locator('#lpFile').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: bytes });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.loop = false; try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const b = document.getElementById('sleepEndBtn'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); });
  await p.waitForTimeout(400);
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.currentTime = Math.max(0, v.duration - 0.2); try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(3000);
  const stopped = await p.evaluate(() => ({ label: document.getElementById('sleepLabel').textContent.trim(), paused: document.getElementById('lpVideo').paused, amb: !!(window.__vpAmb270 && window.__vpAmb270.playing()) }));
  assert.equal(stopped.label, 'Stopped at the end of the video (sleep timer).', 'the timer stopped the clip, saw ' + JSON.stringify(stopped));
  assert.ok(stopped.amb, 'the drift-off sound is playing after the stop, saw ' + JSON.stringify(stopped));

  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.currentTime = 0; try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(1500);
  const resumed = await p.evaluate(() => ({ paused: document.getElementById('lpVideo').paused, amb: !!(window.__vpAmb270 && window.__vpAmb270.playing()), drift: window.__vpDriftTimer9018 || 0, label: document.getElementById('sleepLabel').textContent.trim() }));
  assert.equal(resumed.paused, false, 'playback resumed, saw ' + JSON.stringify(resumed));
  assert.equal(resumed.amb, false, 'resuming stops the drift-off sound, saw ' + JSON.stringify(resumed));
  console.log('drift-off: resuming playback stops the sound');
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
