// Round 3280a: Park the rest computed its upcoming window from row 0 whenever the
// Remove chip had removed the playing row (qAfter remembers the next-up row,
// qPos = -1, adopt no-ops), so already-played rows were parked into Watch later along with the upcoming tail. The window now starts at the remembered row.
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
          { id: 'LXb3EKWsInQ', title: 'Delta' },
          { id: 'M7lc1UVf-VE', title: 'Echo' }
        ]
      }));
    } catch (e) {}
  });
  await boot();
  // play Bravo, remove its row: qAfter remembers Charlie at index 1
  await p.locator('#queueList li').nth(1).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/oHg5SJYRHA0/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  await p.locator('#queueList li').nth(1).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('qParkBtn').click());
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')));
  // upcoming rows parked, the already-played Alpha stays; buggy build parked Alpha too
  require('node:assert/strict').deepEqual(after.queue.map(x => x.id), ['dQw4w9WgXcQ']);
  require('node:assert/strict').deepEqual(after.later.map(x => x.id).sort(), ['LXb3EKWsInQ', 'M7lc1UVf-VE', 'kJQP7kiw5Fk']);
  console.log('round3280a park qAfter window OK');
});
