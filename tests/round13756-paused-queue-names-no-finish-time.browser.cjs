// GUARD-BUDGET: 70 s - one boot, one clip, one pause.
// Round 13756 (lane 13): a paused queue does not promise a finish time.
//
// The queue line reads "2 videos in queue · about 20 min · ends ~12:52 AM". That clock is "now plus the time left", so it only
// exists while the time left is being spent: measured on the tip at 00:32 with nothing playing it said "ends ~12:52 AM" and a
// minute later "ends ~12:53 AM" - a finish time that slides forward and will never arrive. Round 461 took the clock away for a
// loop for the same reason; this pins the paused case. The count and the length stay.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const line = (p) => p.evaluate(() => document.getElementById('queueTime').textContent.trim());

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    hist: [{ id: '9bZkp7q19f0', title: 'Two', dur: 600 }], favs: [], later: [],
    queue: [{ id: '9bZkp7q19f0', title: 'Two' }] })));
  await p.reload();
  await p.waitForTimeout(1600);
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  await p.locator('#lpFile').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: bytes });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(1200);
  await p.evaluate(() => (window.__relang || []).forEach((f) => f()));
  const playing = await line(p);
  assert.ok(/in queue/.test(playing), 'the queue line is drawn, saw ' + JSON.stringify(playing));
  assert.ok(/ends ~/.test(playing), 'a playing queue still names its finish time, saw ' + JSON.stringify(playing));

  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); });
  await p.waitForTimeout(1200);
  await p.evaluate(() => (window.__relang || []).forEach((f) => f()));
  const paused = await line(p);
  assert.ok(/in queue/.test(paused), 'the queue line stays while paused, saw ' + JSON.stringify(paused));
  assert.ok(!/ends ~/.test(paused), 'a paused queue promises no finish time, saw ' + JSON.stringify(paused));
  console.log('queue line: playing ' + JSON.stringify(playing) + ', paused ' + JSON.stringify(paused));
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
