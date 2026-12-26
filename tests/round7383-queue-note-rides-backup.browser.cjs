// A queue row's saved note ("why this is here") rode no backup: the export wrote only {id, title, pin} for the queue
// and the import read only the pin, so a restore on a new phone dropped every queue note.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'qnb00000001', title: 'Queue note one', pin: true, why: 'evening set' }],
      hist: [], favs: [], later: []
    }));
  });
  await boot();
  // Export side: the backup file the export button saves.
  const dl = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('libExport').click())]);
  const path = await dl[0].path();
  const fs = require('node:fs');
  const backup = JSON.parse(fs.readFileSync(path, 'utf8'));
  assert.equal(backup.queue.length, 1, 'the queue is in the backup: ' + JSON.stringify(backup.queue));
  assert.equal(backup.queue[0].why, 'evening set', 'the queue note is exported: ' + JSON.stringify(backup.queue[0]));
  // Import side: a backup's queue note comes back.
  const out = await p.evaluate(async (payload) => {
    window.vpConfirm = function () { return Promise.resolve(true); };
    const inp = document.getElementById('libImportFile');
    const dt = new DataTransfer();
    dt.items.add(new File([payload], 'backup.json', { type: 'application/json' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 800));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  }, JSON.stringify({ app: 'hd-video-player', version: 2, queue: [{ id: 'qnb00000002', title: 'Queue note two', pin: true, why: 'from the old phone' }], favourites: [], later: [], playlists: [], history: [] }));
  const row = out.queue.find(x => x.id === 'qnb00000002');
  assert.ok(row, 'the imported queue row landed: ' + JSON.stringify(out.queue));
  assert.equal(row.why, 'from the old phone', 'the imported queue note is restored: ' + JSON.stringify(row));
  assert.deepEqual(errors, []);
  console.log('PASS a queue note rides the backup both ways');
}).catch(e => { console.error(e); process.exitCode = 1; });
