// Round 9471: when a paste does not all fit, the links that did not fit stay in the box so they can be added after
// making room - and they were written back as bare links, so round 9469's titles were gone by the time the person
// added them. The kept lines carry their titles now, in the same shape the reader understands.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const rows = [];
  for (let i = 0; i < 52; i++) {
    const id = ('k' + i + 'xxxxxxxxxx').slice(0, 11);
    rows.push('#EXTINF:-1,Kept title ' + i + '\nhttps://youtu.be/' + id);
  }
  const text = '#EXTM3U\n' + rows.join('\n') + '\n';
  await p.evaluate(t => { document.getElementById('plPasteBox').value = t; document.getElementById('plPasteAdd').click(); }, text);
  await p.waitForTimeout(1200);
  const first = await p.evaluate(() => ({ q: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length, box: document.getElementById('plPasteBox').value }));
  assert.equal(first.q, 50, 'the queue fills to its cap: ' + first.q);
  assert.match(first.box, /Kept title 50/, 'the kept lines carry the title of the first link that did not fit: ' + JSON.stringify(first.box.slice(0, 120)));
  assert.match(first.box, /Kept title 51/, 'and of the second: ' + JSON.stringify(first.box.slice(0, 200)));

  // The kept text is what a person adds after making room - the titles have to survive that second paste.
  const kept = first.box;
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); l.queue = []; localStorage.setItem('vp-library.v1', JSON.stringify(l)); });
  await boot();
  await p.evaluate(t => { document.getElementById('plPasteBox').value = t; document.getElementById('plPasteAdd').click(); }, kept);
  await p.waitForTimeout(1200);
  const second = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.map(x => x.title));
  assert.deepEqual(second, ['Kept title 50', 'Kept title 51'], 'the kept links land with their titles: ' + JSON.stringify(second));
  assert.deepEqual(errors, []);
  console.log('PASS the links a full queue keeps in the box carry their titles, and adding them later keeps them');
}).catch(error => { console.error(error); process.exitCode = 1; });
