// Round 13912 (worker 14): the queue's Next after a row plays, in the two shapes a duplicate queue makes.
//
// This replaces the flow round 3271's guard used. That guard opened the middle row and then clicked the
// Remove chip on the row at index 1 of the queue that was left - but the app drops the duplicate when a row
// starts playing, so the queue is already one row shorter and the guard was removing a row it did not mean to.
// Its final wait then timed out for a reason that was true of the queue, not a defect: with the duplicate gone
// the playing row was last, so "That was the last video in the queue." was the honest answer.
//
// The app's rule, measured: opening a row from the queue removes it from the queue and drops a duplicate of
// the same video that sat later in the list, so the queue gets shorter than it was seeded.
//
// Two cases, each its own boot:
//   (a) [Bravo one, Alpha, Bravo two, Charlie] - open Alpha: the later Bravo duplicate goes, Charlie is still
//       below, and Next must play Charlie and must NOT say it was the last video.
//   (b) [Bravo one, Alpha, Bravo two] - open Alpha: the duplicate goes and Alpha is now last, so Next must
//       say it was the last video and must not move the player off the row that is playing.
//
// Nothing about the app changed in this round; the guard is re-aimed at what the app does.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const assert = require('node:assert/strict');
  const A = { id: 'dQw4w9WgXcQ', title: 'Bravo one' };
  const B = { id: 'kJQP7kiw5Fk', title: 'Alpha' };
  const A2 = { id: 'dQw4w9WgXcQ', title: 'Bravo two' };
  const C = { id: '9bZkp7q19f0', title: 'Charlie' };
  const seed = (q) => c.addInitScript((queue) => {
    try {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], qcur: null, queue: queue }));
    } catch (e) {}
  }, q);
  const look = () => p.evaluate(() => ({
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || 'null') || {}).queue.map((x) => x.title),
    err: ((document.getElementById('libError') || {}).textContent || '').trim(),
    frame: ((document.querySelector('#frameBox iframe') || {}).src || '')
  }));
  const LAST = 'That was the last video in the queue.';

  // (a) a row still waits below the playing one: Next must play it, and must not say it was the last.
  await seed([A, B, A2, C]);
  await boot();
  await p.locator('#queueList li').nth(1).locator('button.lib-open').click();
  await p.waitForTimeout(2500);
  const afterOpen = await look();
  assert.deepEqual(afterOpen.queue, ['Bravo one', 'Alpha', 'Charlie'],
    'opening Alpha must drop the later Bravo duplicate and leave Charlie below it, got ' + JSON.stringify(afterOpen.queue));
  await p.click('#nextBtn');
  await p.waitForTimeout(3500);
  const afterNext = await look();
  assert.ok(/9bZkp7q19f0/.test(afterNext.frame),
    'Next must play the row waiting below the playing one, got frame ' + afterNext.frame);
  assert.notEqual(afterNext.err, LAST,
    'Next must not say it was the last video while a row waits below, got "' + afterNext.err + '"');
  console.log('PASS a row waiting below the playing one is played by Next');

  // (b) the duplicate drop leaves the playing row last: the same sentence is the honest answer.
  await seed([A, B, A2]);
  await boot();
  await p.locator('#queueList li').nth(1).locator('button.lib-open').click();
  await p.waitForTimeout(2500);
  const bOpen = await look();
  assert.deepEqual(bOpen.queue, ['Bravo one', 'Alpha'],
    'opening Alpha in the three-row duplicate queue must leave two rows, got ' + JSON.stringify(bOpen.queue));
  await p.click('#nextBtn');
  await p.waitForTimeout(2500);
  const bNext = await look();
  assert.equal(bNext.err, LAST,
    'with the playing row last, Next must say it was the last video, got "' + bNext.err + '"');
  assert.ok(/kJQP7kiw5Fk/.test(bNext.frame),
    'the player must stay on the row that is playing, got frame ' + bNext.frame);
  console.log('PASS the last-video sentence is said only when the playing row is last');
});
