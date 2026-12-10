// The Play all / Add to queue chips on the Favourites, Watch later and Recently watched cards rebuilt each row as
// {id, title}, so a pinned row arrived in the queue unpinned and without its note.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [], favs: [],
      later: [{ id: 'ltp00000001', title: 'List tools lecture', pin: true, why: 'read again', ts: Date.now() }]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const row = document.querySelector('.lib-listtools[data-for="lhLater"]');
    if (!row) return { why: 'no list tools row' };
    const add = row.querySelectorAll('button')[1];
    if (!add) return { why: 'no add chip' };
    add.click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue.length, 1, 'the row reached the queue: ' + JSON.stringify(out.queue));
  assert.equal(out.queue[0].pin, true, 'the pin survives: ' + JSON.stringify(out.queue[0]));
  assert.equal(out.queue[0].why, 'read again', 'the note survives: ' + JSON.stringify(out.queue[0]));
  assert.deepEqual(errors, []);
  console.log('PASS the list Play all / Add to queue chips keep a pinned row pinned');
}).catch(e => { console.error(e); process.exitCode = 1; });
