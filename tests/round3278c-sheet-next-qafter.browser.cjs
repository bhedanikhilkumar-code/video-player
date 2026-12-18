// Round 3278c: the long-press sheet's Play next had the same hole round 3273 fixed
// in Queue as next - with the playing row removed (qAfter remembering the next-up
// row, qPos = -1) it adjusted only qPos when splicing and inserted at row 0, so the
// picked video did not land at the remembered spot and the pointer retargeted an
// already-played row. Now mirrors the round 3273 fix.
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
  // right-click Echo's row to raise the quick-actions sheet, choose Play next
  await p.locator('#queueList li').nth(3).click({ button: 'right' });
  await p.waitForSelector('.lpa-sheet281', { timeout: 5000 });
  await p.locator('.lpa-sheet281 button[data-a="next"]').click();
  await p.waitForTimeout(300);
  await p.click('#nextBtn');
  // Echo was asked to play next; the buggy build left the pointer on an old row
  await p.waitForFunction(() => /embed\/M7lc1UVf-VE/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3278c sheet play-next qAfter spot OK');
});
