// Round 3272: the queue row's own Remove chip never moved the qAfter removal pointer.
// Every clean-up chip had the same hole fixed one by one (rounds 292, 296, 297, 3269,
// 3270, 3271), but the basic Remove - the most common queue edit - was missed twice
// over: removing a row ABOVE the pointer's row left it aiming one row late (Next skips
// a video), and its Undo restored the queue but wiped the pointer to -1.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [], later: [], qcur: null,
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'Alpha' },
          { id: 'oHg5SJYRHA0', title: 'Bravo' },
          { id: 'kJQP7kiw5Fk', title: 'Xray' },
          { id: 'LXb3EKWsInQ', title: 'Charlie' }
        ]
      }));
    } catch (e) {}
  });
  await boot();
  // play Bravo from the queue, then remove its row: the qAfter pointer remembers Xray
  await p.locator('#queueList li').nth(1).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/oHg5SJYRHA0/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  await p.locator('#queueList li').nth(1).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  // remove Alpha, the row ABOVE the pointer's row: the pointer must follow Xray down
  await p.locator('#queueList li').nth(0).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  await p.click('#nextBtn');
  // a pointer that followed its row plays Xray; a stale one plays Charlie and skips Xray
  await p.waitForFunction(() => /embed\/kJQP7kiw5Fk/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3272 remove-row qAfter follow OK');
});
