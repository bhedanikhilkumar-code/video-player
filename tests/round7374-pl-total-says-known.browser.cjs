// The playlists glance line sums only the lengths it has learned and printed the total as if it covered every video,
// so a collection whose lengths are mostly unknown read as its full run time.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Known', items: [{ id: 'plk00000001', title: 'Known one' }] },
      { name: 'Unknown', items: [{ id: 'plu00000001', title: 'Unknown one' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [{ id: 'plk00000001', title: 'Known one', ts: now - 5000, t: 0, dur: 600 }]
    }));
  });
  await boot();
  const line = await p.evaluate(() => {
    const el = document.getElementById('plTotalLine');
    return el ? el.textContent : 'no line';
  });
  assert.match(line, /1\/2 lengths known/, 'the line says how many lengths it knows: ' + JSON.stringify(line));
  assert.deepEqual(errors, []);
  console.log('PASS the playlists total says how many lengths it knows');
}).catch(e => { console.error(e); process.exitCode = 1; });
