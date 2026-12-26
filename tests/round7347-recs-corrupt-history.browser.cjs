// A damaged entry in the recent-files history (a null or a string where a record belongs) threw while
// the shelf sorted its rows, so the whole Recommended list came up empty.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'good file.mp4': { p: 2, t: 1700000000000, d: 600 }, 'damaged.mp4': null, 'also damaged.mp4': 'junk' }));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ 'good file.mp4|2048': 120 }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => {
    const list = document.getElementById('lpRecsList505');
    return { rows: list ? list.children.length : -1, text: list ? list.textContent.slice(0, 120) : '' };
  });
  assert.ok(out.rows >= 1, 'the shelf still lists the good file: rows ' + out.rows);
  assert.match(out.text, /good file\.mp4/, 'the good file is shown: ' + out.text);
  assert.deepEqual(errors, []);
  console.log('PASS a damaged history entry does not empty the recent-files shelf');
}).catch(e => { console.error(e); process.exitCode = 1; });
