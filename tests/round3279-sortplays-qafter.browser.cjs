// Round 3279: Sort by most played never tracked the qAfter removal pointer - same
// hole as the round 3277 rating/channel sorts: adopting no-ops while qAfter is set,
// the sort ran from row 0 (dealing already-played rows into the piles) and left the
// pointer aimed at its old index, so Next played whatever row landed there.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6, plays: 6, videos: {
        kJQP7kiw5Fk: { plays: 1 }, LXb3EKWsInQ: { plays: 3 }, 'M7lc1UVf-VE': { plays: 2 }
      } }));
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
  await p.click('#sortPlaysQueueBtn');
  await p.waitForTimeout(300);
  await p.click('#nextBtn');
  // a pointer that followed its row plays Charlie; a stale one plays a different row
  await p.waitForFunction(() => /embed\/kJQP7kiw5Fk/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3279 sort-by-most-played qAfter follow OK');
});
