// Round 3267: Clear upcoming answered "Nothing upcoming in the queue" whenever the
// playing video's row had been removed from the queue (qPos = -1, the qAfter pointer
// remembering the next-play spot), even with a full queue waiting at that spot. The
// qAfter spot is the first upcoming row: clear from there, move the pointer with its
// row when a pin keeps it, clear it when its row is cut, and let Undo restore it.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [], later: [], qcur: null,
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'Alpha' },
          { id: 'oHg5SJYRHA0', title: 'Bravo' },
          { id: 'kJQP7kiw5Fk', title: 'Charlie' },
          { id: 'LXb3EKWsInQ', title: 'Delta' }
        ]
      }));
    } catch (e) {}
  });
  await boot();
  // play the first row FROM the queue so qPos tracks it
  await p.locator('#queueList li').nth(0).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/dQw4w9WgXcQ/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  // remove the playing row: qPos = -1 and the qAfter pointer remembers the next-play spot
  await p.locator('#queueList li').nth(0).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  // Clear upcoming must clear the three rows waiting at the qAfter spot, not claim nothing is upcoming
  await p.click('#clearUpcomingBtn');
  await p.waitForTimeout(600);
  const left = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
  require('node:assert/strict').equal(left, 0, 'the three upcoming rows at the qAfter spot are cleared');
  console.log('round3267 clear upcoming qAfter OK');
});
