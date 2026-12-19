// Round 3276: Sort by length never tracked the qAfter removal pointer. Remove the
// playing row from the queue and the pointer remembers the row that took its
// place, but Sort by length adopted first (a no-op while qAfter is set), reordered from
// row 0 and left the pointer aimed at its old index - so Next played whatever
// row landed there and skipped the remembered one. The pointer now follows its
// row across the reorder, and Undo restores it.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [{ id: 'kJQP7kiw5Fk', title: 'Charlie', dur: 100 }, { id: 'LXb3EKWsInQ', title: 'Delta', dur: 200 }, { id: 'M7lc1UVf-VE', title: 'Echo', dur: 300 }], favs: [], later: [], qcur: null,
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
  // play Bravo from the queue, remove its row: qAfter remembers the next row at 1
  await p.locator('#queueList li').nth(1).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/oHg5SJYRHA0/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  await p.locator('#queueList li').nth(1).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  await p.click('#sortLenQueueBtn');
  await p.waitForTimeout(300);
  await p.click('#nextBtn');
  // a pointer that followed its row plays Charlie; a stale one plays a different row
  await p.waitForFunction(() => /embed\/kJQP7kiw5Fk/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3276e sort-length qAfter follow OK');
});
