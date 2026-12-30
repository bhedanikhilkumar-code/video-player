// GUARD-BUDGET: 60 s - measured against a 5 s default; it seeds a three-link queue, loads the first, and removes the third.
// Run: node tests/round13430-the-card-follows-a-queue-removal.browser.cjs
// Round 13430 (lane 13): the lock-screen card says where a link sits in its queue ("1 of 3"). The card is painted from four
// places - the local file's events, and vp-video-loaded for a link - and none of them is a queue change, so a removal leaves the
// old position on screen: the app's own queue knows it is "1 of 2" and the card still says "1 of 3" until the next video loads.
//
// The player is stubbed for the load only: a real embed never delivers its loaded event in this harness (measured at 25 s with
// mediaSession.metadata null and __vpQPosInfo356 reporting {pos:0,n:0}), so the queue rows carry their own titles here. Every line
// of the app's own wiring - the load, the queue removal, the paint - runs for real.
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

  const read = () => p.evaluate(() => {
    const m = navigator.mediaSession && navigator.mediaSession.metadata;
    return { album: m ? m.album : null, title: m ? m.title : null, q: window.__vpQPosInfo356 ? window.__vpQPosInfo356() : null };
  });
  const before = await read();
  assert.equal(before.album, '1 of 3', 'the card says where the playing link sits, saw ' + JSON.stringify(before));

  const clicked = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.getAttribute('aria-label') || '') === 'Remove: Song 3');
    if (!b) return 'not found';
    b.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the queue removal was driven, saw ' + clicked);
  await p.waitForTimeout(2500);

  const after = await read();
  assert.deepEqual(after.q, { pos: 1, n: 2 }, 'the queue really lost the row, saw ' + JSON.stringify(after.q));
  assert.equal(after.album, '1 of 2',
    'and the card follows it, instead of keeping the position of a queue it is no longer in, saw ' + JSON.stringify(after));

  console.log('PASS 13430: the lock-screen card follows a queue removal - "1 of 3" becomes "1 of 2" without waiting for the next video');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13430: ' + e.message); process.exit(1); });
