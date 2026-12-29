// A queue snapshot stored each row as {id, title}, so restoring a snapshot brought a pinned row back unpinned and
// without its note - and the queue's clean-up chips could then drop it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'snp00000001', title: 'Snap pinned', pin: true, why: 'keep me' }, { id: 'snp00000002', title: 'Plain' }],
      hist: [], favs: [], later: []
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const save = document.getElementById('snapSave269');
    const clear = document.getElementById('clearQueueBtn');
    if (!save || !clear) return { why: 'no snapshot save chip or clear chip' };
    window.vpConfirm = () => Promise.resolve(true);
    save.click();
    await new Promise(r => setTimeout(r, 300));
    clear.click();
    await new Promise(r => setTimeout(r, 400));
    const cleared = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [];
    const rb = [...document.querySelectorAll('#snapList269 button')].find(b => b.textContent.trim() === 'Restore');
    if (!rb) return { why: 'no Restore chip in the snapshot list', cleared };
    rb.click();
    await new Promise(r => setTimeout(r, 400));
    return { cleared, queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why + ' ' + JSON.stringify(out));
  assert.equal(out.cleared.length, 0, 'the queue was cleared before the restore: ' + JSON.stringify(out.cleared));
  const row = out.queue.find(x => x.id === 'snp00000001');
  assert.ok(row, 'the snapshot came back: ' + JSON.stringify(out.queue));
  assert.equal(row.pin, true, 'the pin survives the snapshot round trip: ' + JSON.stringify(row));
  assert.equal(row.why, 'keep me', 'the note survives the snapshot round trip: ' + JSON.stringify(row));
  assert.deepEqual(errors, []);
  console.log('PASS Restoring a queue snapshot keeps a pinned row pinned');
}).catch(e => { console.error(e); process.exitCode = 1; });
