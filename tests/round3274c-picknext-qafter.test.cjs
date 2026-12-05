// Round 3274: the Pick many bar's Play picked next never tracked the qAfter
// removal pointer. With the playing row removed (qAfter remembering the row that
// took its place), the picked videos were inserted at the very top instead of the
// remembered spot and the pointer never moved - so Next played the row the stale
// pointer landed on, not the videos asked to play next.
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
  // play Bravo from the queue, remove its row: qAfter remembers Charlie at 1
  await p.locator('#queueList li').nth(1).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/oHg5SJYRHA0/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  await p.locator('#queueList li').nth(1).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  // ask Delta to play next: it must land at the pointer's spot and play next
  await p.click('#qPickBtn');
  await p.getByRole('button', { name: 'Pick: Delta' }).click();
  await p.click('#qPickNextBtn');
  await p.waitForTimeout(300);
  await p.click('#nextBtn');
  // fixed: Next plays the picked Delta; buggy: the stale pointer plays Alpha
  await p.waitForFunction(() => /embed\/LXb3EKWsInQ/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3274c pick-play-next qAfter spot OK');
});
