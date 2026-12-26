// Round 14441 (w11): a queue that cannot take the link says which reason it is, and stays the length it was.
//
// "+ Add to queue" has two ways to do nothing - the video is already lined up, or the queue is at its 50 - and they are
// different answers to a person: one means "you have it", the other means "make room". The guard drives both against a
// seeded 50-row queue and reads the store and the sentence, because the failure this family keeps producing is a press
// that changes nothing and says nothing, or one that speaks while the store grew past its own cap.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const rows = [];
  for (let i = 0; i < 50; i++) rows.push({ id: 'vid7' + String(1000000 + i), title: 'Q' + i });
  await p.evaluate((Q) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: Q, favs: [], later: [], hist: [] }));
  }, rows);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(600);
  const state = () => p.evaluate(() => ({
    n: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length,
    err: (function () { const e = document.querySelector('#linkError'); return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; })()
  }));
  assert.equal((await state()).n, 50, 'the profile starts with the queue at its 50 cap');

  // 1) a link the queue already holds: nothing is added, and the sentence says that, not "full".
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=vid71000005');
  await p.click('#queueBtn', { force: true });
  await p.waitForTimeout(700);
  const dup = await state();
  assert.equal(dup.n, 50, 'a duplicate does not grow the queue');
  assert.ok(/already in the queue/i.test(dup.err),
    'the duplicate refusal names the reason a person can act on, got: ' + JSON.stringify(dup.err));
  assert.ok(!/holds 50|left out/i.test(dup.err),
    'and it is not the full-queue sentence, which would send them looking for room they do not need, got: ' + JSON.stringify(dup.err));

  // 2) a link the queue does not hold, while it is full: refused, named, and the count says what was left out.
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=vid99999999');
  await p.click('#queueBtn', { force: true });
  await p.waitForTimeout(900);
  const full = await state();
  assert.equal(full.n, 50, 'the full queue stays 50 rather than taking the 51st');
  assert.ok(/holds 50|left out/i.test(full.err),
    'the full-queue refusal says the cap and what was left out, got: ' + JSON.stringify(full.err));
  assert.ok(!/already in the queue/i.test(full.err),
    'and it is not the duplicate sentence, which would be false for a link that was never in the queue, got: ' + JSON.stringify(full.err));
});
