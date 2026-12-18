// Round 3270: Drop Shorts never cleared the qAfter removal pointer when the dropped
// Short WAS the pointer's row - the same hole round 3269 closed in Drop 30+ min. With
// the pointer left on the index, Next could restart the video already playing (when a
// later queue row shared its id) instead of treating the queue as over.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [{ id: 'oHg5SJYRHA0', title: 'Bravo', dur: 30 }], favs: [], later: [], qcur: null,
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'Alpha' },
          { id: 'oHg5SJYRHA0', title: 'Bravo' },
          { id: 'dQw4w9WgXcQ', title: 'Alpha again' }
        ]
      }));
    } catch (e) {}
  });
  await boot();
  await p.locator('#queueList li').nth(0).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/dQw4w9WgXcQ/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  // remove the playing row: the qAfter pointer remembers the next-play spot (Bravo, a 30s Short)
  await p.locator('#queueList li').nth(0).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  await p.click('#qDropShortsBtn');
  await p.waitForTimeout(600);
  await p.evaluate(() => { const f = document.querySelector('#frameBox iframe'); if (f) f.setAttribute('data-still', '1'); });
  await p.click('#nextBtn');
  await p.waitForTimeout(1200);
  const same = await p.evaluate(() => { const f = document.querySelector('#frameBox iframe'); return !!(f && f.getAttribute('data-still') === '1'); });
  require('node:assert/strict').ok(same, 'Next must not restart the playing video after its pointer row was dropped');
  console.log('round3270 drop-shorts qAfter clear OK');
});
