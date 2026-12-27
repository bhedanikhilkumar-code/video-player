// "Queue unwatched" and "Queue top rated" on the Watch later and Favourites cards rebuilt each row as {id, title}, so a
// pinned row arrived in the queue unpinned and without its note - and the queue's clean-up chips could then drop it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [],
      later: [{ id: 'quw00000001', title: 'Unwatched pinned', pin: true, why: 'queued first', ts: Date.now() }],
      favs: [{ id: 'quw00000002', title: 'Fav pinned', pin: true, why: 'fav note', ts: Date.now() }]
    }));
  });
  await boot();
  const laterOut = await p.evaluate(async () => {
    const btn = document.getElementById('laterQueueBtn');
    if (!btn) return { why: 'no later queue chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!laterOut.why, laterOut.why);
  const laterRow = laterOut.queue.find(x => x.id === 'quw00000001');
  assert.ok(laterRow, 'the Watch later row reached the queue: ' + JSON.stringify(laterOut.queue));
  assert.equal(laterRow.pin, true, 'the pin survives from Watch later: ' + JSON.stringify(laterRow));
  assert.equal(laterRow.why, 'queued first', 'the note survives from Watch later: ' + JSON.stringify(laterRow));
  const favOut = await p.evaluate(async () => {
    const btn = document.getElementById('favQueueUnwBtn');
    if (!btn) return { why: 'no favourites queue chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!favOut.why, favOut.why);
  const favRow = favOut.queue.find(x => x.id === 'quw00000002');
  assert.ok(favRow, 'the favourite reached the queue: ' + JSON.stringify(favOut.queue));
  assert.equal(favRow.pin, true, 'the pin survives from favourites: ' + JSON.stringify(favRow));
  assert.equal(favRow.why, 'fav note', 'the note survives from favourites: ' + JSON.stringify(favRow));
  assert.deepEqual(errors, []);
  console.log('PASS Queue unwatched keeps a pinned row pinned, from Watch later and favourites');
}).catch(e => { console.error(e); process.exitCode = 1; });
