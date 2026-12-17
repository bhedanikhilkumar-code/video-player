// Round 3281b: the quick-actions sheet's Remove on a QUEUE row never moved
// qPos/qAfter the way the row's own Remove chip does (round 3272) - removing the playing row itself left qPos dangling, so Next played one row late instead of the row that took its place.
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
  await p.locator('#queueList li').nth(1).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/oHg5SJYRHA0/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  // right-click the playing row and choose Remove from this list
  await p.locator('#queueList li').nth(1).click({ button: 'right' });
  await p.waitForSelector('.lpa-sheet281', { timeout: 5000 });
  await p.locator('.lpa-sheet281 button[data-a="rem"]').click();
  await p.waitForTimeout(400);
  await p.click('#nextBtn');
  await p.waitForFunction(() => /embed\/kJQP7kiw5Fk/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3281b sheet remove playing row OK');
});
