// Restore points were sanitised on load into {name, items} per playlist, so a point's playlist lost its pin, note,
// group, speed, saved volume and lock - and the next save wrote the stripped point back to storage.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: [], hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mine7416', items: [{ id: 'rpb00000001', title: 'B' }] }]));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{
      ts: Date.now() - 60000, name: 'Point A',
      d: { queue: [], favs: [], later: [], playlists: [{ name: 'RP7416', pinned: true, lock: true, note: 'keep me', group: 'G', speed: 1.5, vol: 50, items: [{ id: 'rpa00000001', title: 'A' }] }] }
    }]));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const save = document.getElementById('rpSave');
    if (!save) return { why: 'no save-point chip' };
    save.click();
    await new Promise(r => setTimeout(r, 600));
    const pts = JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]');
    const pt = pts.find(x => x && x.name === 'Point A') || null;
    if (!pt) return { why: 'seeded point gone: ' + JSON.stringify(pts.map(x => x && x.name)) };
    return { pl: (pt.d.playlists || [])[0] || {}, count: pts.length };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.count, 2, 'the new point was added: ' + out.count);
  assert.equal(out.pl.name, 'RP7416', 'the playlist is still in the point: ' + JSON.stringify(out.pl));
  assert.equal(out.pl.lock, true, 'its lock survived: ' + JSON.stringify(out.pl));
  assert.equal(out.pl.pinned, true, 'its pin survived: ' + JSON.stringify(out.pl));
  assert.equal(out.pl.note, 'keep me', 'its note survived: ' + JSON.stringify(out.pl));
  assert.equal(out.pl.vol, 50, 'its saved volume survived: ' + JSON.stringify(out.pl));
  assert.equal(out.pl.speed, 1.5, 'its default speed survived: ' + JSON.stringify(out.pl));
  assert.deepEqual(errors, []);
  console.log('PASS a restore point keeps its playlists\' pin, note, speed, volume and lock');
}).catch(e => { console.error(e); process.exitCode = 1; });
