// Tidy Watch later offers a group called "Already watched to the end". Its test treated any history
// row with no saved position as finished, so a video you opened but never played (t = 0, not marked
// watched) was offered for removal under that name. Only a finished row counts now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], hist: [
        { id: 'opened00001', title: 'opened but never played', ts: Date.now() - 60000, t: 0 },
        { id: 'finished001', title: 'watched to the end', ts: Date.now() - 120000, t: 0, done: true }
      ],
      later: [
        { id: 'opened00001', title: 'opened but never played', ts: Date.now() - 60000 },
        { id: 'finished001', title: 'watched to the end', ts: Date.now() - 120000 }
      ]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const b = document.getElementById('tidyBtn'); if (b) b.click(); });
  const rows = await p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#tidyPanel .bin-row span'), e => e.textContent));
  const watchedRow = rows.find(t => /watched to the end/i.test(t)) || '';
  assert.ok(watchedRow, 'the watched group is listed: ' + JSON.stringify(rows));
  assert.match(watchedRow, /\(1\)/, 'only the finished video is offered: ' + JSON.stringify(rows));
  // Removing that group must leave the opened-but-unplayed video in Watch later.
  await p.evaluate(() => {
    const spans = Array.prototype.slice.call(document.querySelectorAll('#tidyPanel .bin-row span'));
    const hit = spans.find(s => /watched to the end/i.test(s.textContent));
    if (hit) hit.parentNode.querySelector('button').click();
  });
  const later = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later.map(x => x.id));
  assert.ok(later.indexOf('opened00001') >= 0, 'the unplayed video stays in Watch later: ' + JSON.stringify(later));
  assert.ok(later.indexOf('finished001') < 0, 'the finished video is removed: ' + JSON.stringify(later));
  assert.deepEqual(errors, []);
  console.log('PASS Tidy Watch later only offers videos actually watched to the end');
}).catch(e => { console.error(e); process.exitCode = 1; });
