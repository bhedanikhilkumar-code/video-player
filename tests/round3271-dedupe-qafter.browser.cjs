// Round 3271: Remove duplicates never cleared the qAfter removal pointer when the
// duplicate it removed WAS the pointer's row - the same hole rounds 3269/3270 closed in
// Drop 30+ min and Drop Shorts. The pointer then dangled past the shorter queue, so Next
// played nothing even though a real upcoming row waited; clearing it lets the usual
// adopt-the-playing-row logic find the true next row.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [], later: [], qcur: null,
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'Bravo one' },
          { id: 'kJQP7kiw5Fk', title: 'Alpha' },
          { id: 'dQw4w9WgXcQ', title: 'Bravo two' }
        ]
      }));
    } catch (e) {}
  });
  await boot();
  // play the middle row from the queue, then remove it: the qAfter pointer remembers
  // that spot, which now holds "Bravo two" - the duplicate dedupe removes
  await p.locator('#queueList li').nth(1).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/kJQP7kiw5Fk/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  await p.locator('#queueList li').nth(1).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  await p.click('#dedupeQueueBtn');
  await p.waitForTimeout(600);
  await p.click('#nextBtn');
  // the only row left is Bravo one; a cleared pointer finds it, a dangling one plays nothing
  await p.waitForFunction(() => /embed\/dQw4w9WgXcQ/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3271 dedupe qAfter clear OK');
});
