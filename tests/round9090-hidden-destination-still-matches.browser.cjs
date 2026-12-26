// Round 9090: a queue filter can hide a match even when the queue is the destination.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: [{ id: 'queued00001', title: 'Alpha sample' }, { id: 'queued00002', title: 'Beta sample' }],
    later: [{ id: 'saved000001', title: 'Gamma sample', dur: 60 }, { id: 'saved000002', title: 'Delta sample', dur: 2400 }], favs: [], hist: [],
  })));
  await boot();
  const library = p.locator('#library');
  if (await library.evaluate(el => el.classList.contains('sec-collapsed'))) await library.locator('.sec-toggle').click();
  const input = p.locator('#libSearch');
  const filter = p.locator('#qFilter297');
  const action = p.locator('#libQueueMatchBtn');
  const reason = p.locator('#libError');
  await filter.fill('beta');
  await input.fill('alpha');
  await p.waitForFunction(() => [...document.querySelectorAll('#queueList [data-vid]')].some(row => row.dataset.vid === 'queued00001' && row.dataset.qfhide === '1'));
  await action.click();
  const queueHidden = await reason.textContent();
  await filter.fill('');
  await action.click();
  assert.equal(await reason.textContent(), 'Everything that matches is already in the queue.');
  await input.fill('');
  const laterLength = p.locator('#laterLenBtn');
  for (let i = 0; i < 3; i++) await laterLength.click();
  assert.match(await laterLength.textContent(), /over 30 min/);
  await input.fill('gamma');
  const later = p.locator('#libLaterMatchBtn');
  await later.click();
  const laterHidden = await reason.textContent();
  await input.fill('');
  await laterLength.click();
  await input.fill('gamma');
  await later.click();
  assert.equal(await reason.textContent(), 'Everything that matches is already in Watch later.');
  assert.deepEqual([queueHidden, laterHidden], Array(2).fill('These filters are hiding every match.'));
  console.log('PASS both match actions distinguish a filtered destination match from an absent match');
}).catch(e => { console.error(e); process.exitCode = 1; });
