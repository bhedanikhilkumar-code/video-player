// Round 3274: the Pick many bar's Move to top never tracked the qAfter removal
// pointer. Remove picked and Keep only picked were fixed in round 292 to follow
// the pointer's row, but the reorder buttons were missed: Move to top reordered
// the queue and left qAfter aimed at its old index - a different row - so Next
// played the wrong video and skipped the one the pointer remembered.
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
  // play Alpha from the queue, remove its row: qAfter remembers Bravo at 0
  await p.locator('#queueList li').nth(0).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/dQw4w9WgXcQ/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  await p.locator('#queueList li').nth(0).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  // pick Charlie and move it to the top: the pointer must stay on Bravo
  await p.click('#qPickBtn');
  await p.getByRole('button', { name: 'Pick: Charlie' }).click();
  await p.click('#qPickTopBtn');
  await p.waitForTimeout(300);
  await p.click('#nextBtn');
  // a pointer that followed Bravo plays Bravo; a stale one plays Charlie and skips Bravo
  await p.waitForFunction(() => /embed\/oHg5SJYRHA0/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3274a pick-to-top qAfter follow OK');
});
