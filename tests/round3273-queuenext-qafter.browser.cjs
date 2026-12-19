// Round 3273: the multi-link "Queue as next" button never moved the qAfter removal
// pointer. The single-video Play next (round 297 fix 5) inserts at the remembered
// qAfter spot and makes the inserted row what Next plays; the link box's Queue as
// next inserts at row 0 whenever qPos is -1 and only ever adjusts qPos. With the
// playing row removed (qAfter remembering the row that took its place), a new video
// "queued as next" landed at the top, left the pointer aimed at the wrong row, and
// Next played that wrong row - the video asked to play next never did.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [], later: [], qcur: null,
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'Alpha' },
          { id: 'oHg5SJYRHA0', title: 'Bravo' },
          { id: 'kJQP7kiw5Fk', title: 'Charlie' }
        ]
      }));
    } catch (e) {}
  });
  await boot();
  // play Charlie from the queue, then remove its row: qAfter remembers Bravo at 1
  await p.locator('#queueList li').nth(2).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/kJQP7kiw5Fk/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  await p.locator('#queueList li').nth(2).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  // queue a brand-new video as next: it must land at the pointer's spot and play next
  await p.fill('#linkInput', 'https://youtu.be/LXb3EKWsInQ');
  await p.click('#queueNextBtn');
  await p.waitForTimeout(400);
  await p.click('#nextBtn');
  // fixed: Next plays the queued-as-next Xray; buggy: the stale pointer plays Alpha
  await p.waitForFunction(() => /embed\/LXb3EKWsInQ/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3273 queue-as-next qAfter spot OK');
});
