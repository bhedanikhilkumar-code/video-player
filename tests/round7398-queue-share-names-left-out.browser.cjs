// A ?q= shared queue link added the rows that fit and said "Added N videos" as if all of them landed - the ones past
// the 50-video cap vanished without a word. The note names them now, as the Watch later share already did.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors, origin }) => {
  const payload = Buffer.from(JSON.stringify({ v: [['sqs00000001', 'Shared one'], ['sqs00000002', 'Shared two'], ['sqs00000003', 'Shared three']] })).toString('base64url');
  const seeded = await p.evaluate(() => {
    const queue = [];
    for (let i = 1; i <= 49; i++) queue.push({ id: 'sqq' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs: [], later: [] }));
    return queue.length;
  });
  assert.equal(seeded, 49);
  await p.goto(origin + '/?q=' + payload, { waitUntil: 'domcontentloaded', timeout: 20000 });
  const add = p.locator('.plshare-banner button', { hasText: 'Add to my queue' }).first();
  await add.waitFor({ state: 'visible', timeout: 8000 });
  await add.click();
  await p.waitForLoadState('load', { timeout: 20000 });
  await p.waitForTimeout(600);
  const out = await p.evaluate(() => ({
    note: ((document.getElementById('vpToast') || {}).textContent || '') + ' | ' + ((document.getElementById('queueModeMsg') || {}).textContent || ''),
    queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []
  }));
  assert.equal(out.queue.length, 50, 'the queue filled to its cap: ' + out.queue.length);
  assert.ok(out.queue.some(x => x.id === 'sqs00000001'), 'the one that fit is in the queue');
  /* Round 17372 (lane w27): the note says "Added one video from the shared link." for a single row - the pin that asked for
     the digit had been red since that wording went in. */
  assert.match(out.note, /Added (one|1) video from the shared link/, 'the note still says what landed: ' + out.note);
  assert.match(out.note, /2 not added/, 'the note names the two that did not fit: ' + out.note);
  assert.match(out.note, /full at 50/, 'and why: ' + out.note);
  assert.deepEqual(errors, []);
  console.log('PASS A shared queue link names the videos that did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
