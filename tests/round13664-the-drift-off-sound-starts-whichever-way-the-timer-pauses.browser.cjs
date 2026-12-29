// GUARD-BUDGET: 60 s - one boot, one reload, one link load, one simulated end.
// Round 13664 (lane 13): the drift-off sound starts whichever way the sleep timer pauses the video.
//
// The sleep card says the drift-off sound plays "when the sleep timer pauses the video". Three things pause it: the clock
// timer, the stop-after-N count and the stop-at-end chip. Measured on the tip, the count paused it in silence - the card said
// "Stopped at the end of the video (sleep timer)." and the ambient player never started, so the sound only came for one of the
// three. This pins the count path; the clock path already started it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ sleepAfter300: 'rain' }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: '9bZkp7q19f0', title: 'Two' }] }));
  });
  await p.reload();
  await p.waitForTimeout(1500);
  await p.locator('#linkInput').fill('https://youtu.be/dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(4000);
  const chosen = await p.evaluate(() => {
    const lit = Array.from(document.querySelectorAll('#sleepAfterChips300 button')).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim());
    return lit;
  });
  assert.deepEqual(chosen, ['Rain'], 'the card shows Rain as the sound after the timer, saw ' + JSON.stringify(chosen));
  await p.evaluate(() => Array.from(document.querySelectorAll('#sleepVidsChips button')).find((b) => b.dataset.v === '1').click());
  await p.waitForTimeout(400);
  await p.evaluate(() => { const f = document.querySelector('iframe'); window.dispatchEvent(new MessageEvent('message', { data: { event: 'onStateChange', info: 0 }, origin: 'https://www.youtube.com', source: f.contentWindow })); });
  await p.waitForTimeout(2500);
  const after = await p.evaluate(() => ({
    label: document.getElementById('sleepLabel').textContent.trim(),
    playing: !!(window.__vpAmb270 && window.__vpAmb270.playing && window.__vpAmb270.playing()),
    drift: window.__vpDriftTimer9018 || null,
  }));
  assert.equal(after.label, 'Stopped at the end of the video (sleep timer).', 'the count timer paused playback, saw ' + JSON.stringify(after));
  assert.ok(after.playing && after.drift, 'the drift-off sound the card promises starts when the count timer pauses the video, saw ' + JSON.stringify(after));
  console.log('drift-off: the count timer starts the sound the card promises');
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
