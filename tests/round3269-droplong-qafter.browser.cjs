// Round 3269: Drop 30+ min never cleared the qAfter removal pointer when the dropped
// long video WAS the pointer's row. Keep next 10 (round 296 fix 4) clears the pointer
// when its row is trimmed away; Drop 30+ only moved it for rows dropped above. With the
// pointer left on the index, Next could restart the video already playing (when a later
// queue row shares its id) instead of treating the queue as over.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [{ id: 'oHg5SJYRHA0', title: 'Bravo', dur: 2100 }], favs: [], later: [], qcur: null,
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'Alpha' },
          { id: 'oHg5SJYRHA0', title: 'Bravo' },
          { id: 'dQw4w9WgXcQ', title: 'Alpha again' }
        ]
      }));
    } catch (e) {}
  });
  await boot();
  // play the first row FROM the queue so qPos tracks it
  await p.locator('#queueList li').nth(0).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/dQw4w9WgXcQ/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  // remove the playing row: qPos = -1, the qAfter pointer remembers the next-play spot (Bravo)
  await p.locator('#queueList li').nth(0).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  // Drop 30+ min: Bravo (learned length 35:00) is dropped - it IS the pointer's row
  await p.click('#qDropLongBtn');
  await p.waitForTimeout(600);
  // tag the live iframe, then Next: the queue holds only Alpha again (same id as playing),
  // so a stale pointer replays the playing video; a cleared one sees the queue is over
  await p.evaluate(() => { const f = document.querySelector('#frameBox iframe'); if (f) f.setAttribute('data-still', '1'); });
  await p.click('#nextBtn');
  await p.waitForTimeout(1200);
  const same = await p.evaluate(() => { const f = document.querySelector('#frameBox iframe'); return !!(f && f.getAttribute('data-still') === '1'); });
  require('node:assert/strict').ok(same, 'Next must not restart the playing video after its pointer row was dropped');
  console.log('round3269 drop-long qAfter clear OK');
});
