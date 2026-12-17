// Round 3278: Surprise me built its pick pool from row 0 whenever the Remove chip
// had removed the playing row (qAfter remembers the next-up row, qPos = -1, and the
// adopt call no-ops), so the dice could land on an already-played row even though
// the feature only means to pick from the UPCOMING queue ("Nothing upcoming in the
// queue to pick from"). Start the pool at the remembered row instead.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      Math.random = () => 0; // deterministic: picks pool[0]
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
  await p.evaluate(() => document.getElementById('qSurpriseBtn').click());
  // a pool that starts at the remembered row picks Charlie first; a pool starting
  // at row 0 picks the already-played Alpha
  await p.waitForFunction(() => /embed\/kJQP7kiw5Fk/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3278 surprise qAfter pool start OK');
});
