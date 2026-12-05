// Round 3281a: the quick-actions sheet's Remove on a QUEUE row never moved
// qPos/qAfter the way the row's own Remove chip does (round 3272) - removing a row above the playing one left qPos aiming one row late, so Next skipped a video.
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
  await p.locator('#queueList li').nth(2).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/kJQP7kiw5Fk/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  // right-click Alpha's row and choose Remove from this list
  await p.locator('#queueList li').nth(0).click({ button: 'right' });
  await p.waitForSelector('.lpa-sheet281', { timeout: 5000 });
  await p.locator('.lpa-sheet281 button[data-a="rem"]').click();
  await p.waitForTimeout(400);
  await p.click('#nextBtn');
  await p.waitForFunction(() => /embed\/LXb3EKWsInQ/.test((document.querySelector('#frameBox iframe') || {}).src || ''), null, { timeout: 5000 });
  console.log('round3281a sheet remove above playing OK');
});
