// Round 9077: a search with no matches must not claim its videos are already saved.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: [{ id: 'queued00001', title: 'Queued sample' }],
    later: [{ id: 'saved000001', title: 'Saved sample' }], favs: [], hist: [],
  })));
  await boot();
  const library = p.locator('#library');
  if (await library.evaluate(el => el.classList.contains('sec-collapsed'))) {
    await library.locator('.sec-toggle').click();
  }
  const input = p.locator('#libSearch');
  const reason = p.locator('#libError');
  const queue = p.locator('#libQueueMatchBtn');
  const later = p.locator('#libLaterMatchBtn');
  await input.fill('missing from every list');
  await queue.click();
  const emptyQueue = await reason.textContent();
  await later.click();
  assert.deepEqual([emptyQueue, await reason.textContent()], ['No matches.', 'No matches.']);

  await input.fill('queued sample');
  await queue.click();
  assert.equal(await reason.textContent(), 'Everything that matches is already in the queue.');
  await input.fill('saved sample');
  await later.click();
  assert.equal(await reason.textContent(), 'Everything that matches is already in Watch later.');
  assert.deepEqual(await p.evaluate(() => {
    const { queue, later } = JSON.parse(localStorage.getItem('vp-library.v1'));
    return [queue.map(x => x.id), later.map(x => x.id)];
  }), [['queued00001'], ['saved000001']]);
  console.log('PASS matching nothing is different from everything already being saved');
}).catch(e => { console.error(e); process.exitCode = 1; });
