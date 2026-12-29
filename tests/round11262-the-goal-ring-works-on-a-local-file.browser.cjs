/* Round 11257 (w2): the goal ring works on a local file, not only on YouTube.

   The Goal ring chip promises a ring that fills towards today's watch goal, and the round that added it says it works on
   YouTube and local videos. gringTick() gates on !!curId, and a device file has no curId, so the ring is hidden for every
   local file no matter how much has been watched.

   This guard sets a 15-minute daily goal, turns the ring on, plays a device file and asks whether the ring is on screen.
*/
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.goalRing = true; pr.goalMin = 15;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await boot();
  const pref = await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); return { goalRing: pr.goalRing, goalMin: pr.goalMin }; });
  assert.deepEqual(pref, { goalRing: true, goalMin: 15 }, 'the ring is on with a 15 minute goal');

  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; await v.play().catch(() => {}); });
  // the controls auto-hide while a video plays, and the ring is meant to be hidden with them, so the pointer is moved
  // over the frame first: this guard is asking whether a device file can show the ring at all, not how long it lingers
  await p.mouse.move(400, 400);
  await p.waitForTimeout(600);

  // the ring is repainted on a timer, so this waits for it rather than sampling once
  await p.waitForFunction(() => {
    const el = document.getElementById('vpGoalRing');
    return el && el.hidden === false;
  }, null, { timeout: 12000 }).catch((e) => { throw new Error('round11262-the-goal-ring-works-on-a-local-file: the goal ring never came up within its timeout - the ring this guard measures is that element, so a timeout here is the finding, not a slow box: ' + e.message); });
  const st = await p.evaluate(() => {
    const el = document.getElementById('vpGoalRing');
    return { exists: !!el, hidden: el ? el.hidden : null, display: el ? getComputedStyle(el).display : null };
  });
  assert.equal(st.exists, true, 'the ring element is on the page');
  assert.equal(st.hidden, false, 'the ring is shown while a device file plays: ' + JSON.stringify(st));
  console.log('PASS a device file in front shows the goal ring');
});
