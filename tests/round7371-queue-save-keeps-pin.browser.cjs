// "Save the queue to Watch later" rebuilt each row as {id, title, ts}, so a pinned queue row (a pin the queue's own
// clean-up chips honour) arrived unpinned, and the same happened saving the queue to favourites.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'qpin0000001', title: 'Pinned in queue', pin: true }],
      favs: [], later: [], hist: []
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const toasts = [];
    document.getElementById('queueToLaterBtn').click();
    await new Promise(r => setTimeout(r, 300));
    const t = document.getElementById('vpToast'); if (t) toasts.push(t.textContent);
    const d1 = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    document.getElementById('queueToFavBtn').click();
    await new Promise(r => setTimeout(r, 300));
    const d2 = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { later: d1.later || [], favs: d2.favs || [], toasts };
  });
  assert.equal(out.later.length, 1, 'the queue row reached Watch later: ' + JSON.stringify(out));
  assert.equal(out.later[0].pin, true, 'the pin survives the save to Watch later: ' + JSON.stringify(out.later[0]));
  assert.equal(out.favs.length, 1, 'the queue row reached favourites: ' + JSON.stringify(out.favs));
  assert.equal(out.favs[0].pin, true, 'the pin survives the save to favourites: ' + JSON.stringify(out.favs[0]));
  assert.deepEqual(errors, []);
  console.log('PASS saving the queue keeps a pinned row pinned in Watch later and in favourites');
}).catch(e => { console.error(e); process.exitCode = 1; });
