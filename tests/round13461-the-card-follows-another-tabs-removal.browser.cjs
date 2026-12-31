// GUARD-BUDGET: 75 s - measured against a 5 s default; it boots two pages in one context and drives the real Remove in the second.
// Run: node tests/round13446-the-card-follows-another-tabs-removal.browser.cjs
// Round 13446 (lane 13): round 13430 made the lock-screen card follow a queue change in its own tab, by listening to the library's
// own event. A change made in ANOTHER tab never dispatches that event here - it arrives as a storage event - so the card keeps the
// position of a queue it no longer holds: tab A reads "1 of 3" while the queue it reads says {pos:1,n:2}, until the next video loads.
//
// The player is stubbed for the load only, as in 13430: a real embed never delivers its loaded event in this harness, so the queue
// rows carry their own titles. The load, the removal in the other tab, the storage event and the paint are all the app's own path.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const ids = ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk'];
  await p.evaluate((ids) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: ids.map((id, i) => ({ id: id, title: 'Song ' + (i + 1) })), later: [] }));
  }, ids);
  await p.reload();
  await p.waitForTimeout(1000);

  await p.locator('#linkInput').fill('https://youtu.be/dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(4500);

  const read = (page) => page.evaluate(() => {
    const m = navigator.mediaSession && navigator.mediaSession.metadata;
    return { album: m ? m.album : null, q: window.__vpQPosInfo356 ? window.__vpQPosInfo356() : null };
  });
  const before = await read(p);
  assert.equal(before.album, '1 of 3', 'this tab card says where the playing link sits, saw ' + JSON.stringify(before));

  const p2 = await p.context().newPage();
  await p2.goto(p.url());
  await p2.waitForTimeout(1500);
  const clicked = await p2.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.getAttribute('aria-label') || '') === 'Remove: Song 3');
    if (!b) return 'not found';
    b.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the other tab removed the row with its own control, saw ' + clicked);
  await p.waitForTimeout(2500);

  const after = await read(p);
  assert.deepEqual(after.q, { pos: 1, n: 2 }, 'this tab reads the queue the other tab changed, saw ' + JSON.stringify(after.q));
  assert.equal(after.album, '1 of 2',
    'and its card follows that change instead of keeping the position of a queue it no longer holds, saw ' + JSON.stringify(after));

  // And the same-tab case round 13430 landed still holds: a removal here is followed at once, with no storage event involved.
  const same = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.getAttribute('aria-label') || '') === 'Remove: Song 2');
    if (!b) return 'not found';
    b.click();
    return 'clicked';
  });
  assert.equal(same, 'clicked', 'this tab removes a row with its own control, saw ' + same);
  await p.waitForTimeout(2000);
  const afterSame = await read(p);
  assert.deepEqual(afterSame.q, { pos: 1, n: 1 }, 'the queue is down to the playing row, saw ' + JSON.stringify(afterSame.q));
  assert.equal(afterSame.album, 'HD Video Player',
    'and a queue of one stops naming a position, as round 13243 set it, saw ' + JSON.stringify(afterSame));

  console.log('PASS 13446: the card follows a queue removal made in another tab - "1 of 3" becomes "1 of 2" here without waiting for the next video');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13446: ' + e.message); process.exit(1); });
