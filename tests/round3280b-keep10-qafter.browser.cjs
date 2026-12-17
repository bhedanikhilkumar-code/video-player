// Round 3280b: Keep next 10 computed its upcoming window from row 0 whenever the
// Remove chip had removed the playing row (qAfter remembers the next-up row,
// qPos = -1, adopt no-ops), so the already-played rows counted toward the kept ten, cutting upcoming rows that should have stayed. The window now starts at the remembered row.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [], later: [], qcur: null,
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'Row 0' },
          { id: 'oHg5SJYRHA0', title: 'Row 1' },
          { id: 'kJQP7kiw5Fk', title: 'Row 2' },
          { id: 'LXb3EKWsInQ', title: 'Row 3' },
          { id: 'M7lc1UVf-VE', title: 'Row 4' },
          { id: 'aaaaaaaaa01', title: 'Row 5' },
          { id: 'aaaaaaaaa02', title: 'Row 6' },
          { id: 'aaaaaaaaa03', title: 'Row 7' },
          { id: 'aaaaaaaaa04', title: 'Row 8' },
          { id: 'aaaaaaaaa05', title: 'Row 9' },
          { id: 'aaaaaaaaa06', title: 'Row 10' },
          { id: 'aaaaaaaaa07', title: 'Row 11' },
          { id: 'aaaaaaaaa08', title: 'Row 12' }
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
  await p.evaluate(() => document.getElementById('qKeepBtn').click());
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map(x => x.id));
  // keeps the played row plus all 10 upcoming (only the 12th drops); buggy build
  // counted the played row in the ten and cut two upcoming rows
  require('node:assert/strict').equal(after.length, 11);
  require('node:assert/strict').equal(after[0], 'dQw4w9WgXcQ');
  require('node:assert/strict').ok(after.indexOf('aaaaaaaaa07') >= 0, 'the 10th upcoming row stays');
  require('node:assert/strict').ok(after.indexOf('aaaaaaaaa08') < 0, 'the 11th upcoming row is cut');
  console.log('round3280b keep-10 qAfter window OK');
});
