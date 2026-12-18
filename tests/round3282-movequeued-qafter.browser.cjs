// Round 3282: the queue reorder (drag / grip arrow keys) adjusted qPos for the move
// but never qAfter - with the playing row removed, dragging a row across the
// remembered next-up row left the pointer glued to its old index, so Next played
// the row that moved in instead of the remembered one.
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
  // move Delta (index 2) above the remembered row with the grip's ArrowUp
  await p.locator('#queueList li').nth(2).locator('button.q-grip').focus();
  await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(400);
  await p.click('#nextBtn');
  // the pointer must follow Charlie to index 2; a glued pointer plays Delta
  await p.waitForFunction(() => /embed\/kJQP7kiw5Fk/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3282 moveQueued qAfter follow OK');
});
