// Round 9378: the Undo toast ends when the tab does, so a person who cleared 214 history rows and reloaded for any
// reason got nothing back (round 9377's fourth reading). Each bulk clear now writes one restore point for its own list
// at the moment of the clear, and the library shows it as a visible entry a person can find - not a message that has
// already gone. It expires after a day and is deleted when it does, and a second clear of the same list replaces it
// rather than stacking. This test asserts the restore after a reload, the replacement, and the expiry freeing the
// storage.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (n) => p.evaluate(count => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.removeItem('vp-clear-restore.v1');
    const hist = [];
    for (let i = 0; i < count; i++) hist.push({ id: 'id' + String(i).padStart(9, '0'), title: 'Row ' + i, t: Date.now() - i * 1000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist, favs: [], later: [], queue: [], playlists: [] }));
  }, n);
  const lib = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []);
  const point = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-clear-restore.v1') || '{}'); } catch (e) { return 'unreadable'; } });
  const rowText = () => p.evaluate(() => { const r = document.getElementById('clearRestore9378'); return r && !r.hidden ? (r.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(900); };

  await boot();
  await seed(3);
  await boot2();
  assert.equal((await lib()).length, 3, 'seeded three history rows');
  assert.equal(await rowText(), '', 'nothing is offered before anything was cleared');

  // clear, then reload WITHOUT touching the toast: the restore has to be findable in the page
  await p.evaluate(() => document.querySelector('#clearHistBtn').click());
  await p.waitForTimeout(900);
  assert.equal((await lib()).length, 0, 'the clear removed the rows');
  await boot2();
  assert.equal((await lib()).length, 0, 'the reload did not bring them back by itself');
  const offered = await rowText();
  assert.match(offered, /Restore History \(3 videos/, 'after a reload the library offers the restore without a toast to lean on (' + JSON.stringify(offered) + ')');
  const point1 = await point();
  assert.equal(point1.hist.total, 3, 'the restore point holds what the clear removed (' + JSON.stringify(point1).slice(0, 120) + ')');
  await p.evaluate(() => document.querySelector('#clearRestore9378 button[data-restore9378="hist"]').click());
  await p.waitForTimeout(900);
  const back = await lib();
  assert.equal(back.length, 3, 'the restore returns every row it promised (' + back.length + ')');
  assert.deepEqual(back.map(r => r.title), ['Row 0', 'Row 1', 'Row 2'], 'in the order they were in');
  assert.equal((await point()).hist, undefined, 'the point is used up once it is restored');
  assert.equal(await rowText(), '', 'and the entry goes away with it');

  // a second clear of the same list replaces the first point rather than stacking
  await p.evaluate(() => document.querySelector('#clearHistBtn').click());
  await p.waitForTimeout(800);
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1')); l.hist = [{ id: 'zzzzzzzzzzz', title: 'Later row', t: Date.now() }]; localStorage.setItem('vp-library.v1', JSON.stringify(l)); });
  await boot2();
  await p.evaluate(() => document.querySelector('#clearHistBtn').click());
  await p.waitForTimeout(800);
  const after2 = await point();
  assert.equal(Object.keys(after2).length, 1, 'one restore point for the list, not two (' + JSON.stringify(Object.keys(after2)) + ')');
  assert.equal(after2.hist.total, 1, 'and it holds the most recent clear');
  assert.match(await rowText(), /Restore History \(1 video/, 'the entry names the latest clear (' + JSON.stringify(await rowText()) + ')');

  // the negative: past the window the point is gone and the storage is freed
  await p.evaluate(() => { const all = JSON.parse(localStorage.getItem('vp-clear-restore.v1')); all.hist.at = Date.now() - 25 * 60 * 60 * 1000; localStorage.setItem('vp-clear-restore.v1', JSON.stringify(all)); });
  await boot2();
  assert.equal(await rowText(), '', 'an expired point is not offered (' + JSON.stringify(await rowText()) + ')');
  const stored = await point();
  assert.equal(Object.keys(stored).length, 0, 'and it is deleted from the device, not kept as a copy of the data (' + JSON.stringify(stored).slice(0, 160) + ')');
  console.log('PASS a clear can be restored after a reload, a second clear replaces the point, and an expired point is deleted');
}).catch(e => { console.error(e); process.exitCode = 1; });
