// The queue's Clear chip wiped a pinned queue row without a word, while Drop 30+ min, Remove duplicates, Clear
// watched and Keep next 10 all leave a pinned row alone.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'clq00000001', title: 'Pinned queued', pin: true }, { id: 'clq00000002', title: 'Plain queued' }],
      hist: [], favs: [], later: []
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('clearQueueBtn');
    if (!btn) return { why: 'no clear queue chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 300));
    return { text: (document.getElementById('vpToast') || {}).textContent || '', queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue.length, 0, 'queue cleared: ' + JSON.stringify(out.queue));
  assert.ok(/1 pinned video/.test(out.text), 'the toast names the pinned row: ' + out.text);
  assert.deepEqual(errors, []);
  console.log('PASS Clear queue names the pinned video it cleared');
}).catch(e => { console.error(e); process.exitCode = 1; });
