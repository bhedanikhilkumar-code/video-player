/* Round 14862 (w3-storage): after an import, the Clear snapshot still brings back exactly the rows it named. */
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const A = 'dQw4w9WgXcQ', B = '9bZkp7q19f0', C = 'kJQP7kiw5Fk', D = 'aaaaaaaaaaa', E = 'bbbbbbbbbbb';
  const lib = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) { return {}; } });
  const ids = (l) => (Array.isArray(l.queue) ? l.queue.map((r) => r && r.id) : []);

  await p.evaluate(({ A, B, C }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'a' }, { id: B, title: 'b' }, { id: C, title: 'c' }], favs: [], later: [], hist: [], qcur: A }));
  }, { A, B, C });
  await p.reload({ waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  // 1. clear the queue the way a person does, so the snapshot is the app's own
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.locator('#clearQueueBtn').click({ timeout: 10000 });
  await p.waitForTimeout(600);
  const confirm = p.getByRole('button', { name: /^Clear$/ }).first();
  if (await confirm.count().catch(() => 0)) await confirm.click({ timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(1200);
  const snapRaw = await p.evaluate(() => localStorage.getItem('vp-clear-restore.v1'));
  const snap = JSON.parse(snapRaw || '{}');
  assert.ok(snap.queue && Array.isArray(snap.queue.rows), 'clearing the queue writes its snapshot');
  assert.deepEqual(snap.queue.rows.map((r) => r.id), [A, B, C], 'the snapshot names the three rows that were cleared');

  // 2. the device moves on, then a real export and import round trip
  await p.evaluate(({ D, E }) => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1'));
    l.queue = [{ id: D, title: 'd' }, { id: E, title: 'e' }]; l.qcur = D;
    localStorage.setItem('vp-library.v1', JSON.stringify(l));
  }, { D, E });
  await p.reload({ waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  const dl = p.waitForEvent('download', { timeout: 20000 });
  await p.locator('#libExport').click({ timeout: 10000 });
  const d = await dl;
  const path = require('path').join(require('os').tmpdir(), 'round-backup-restore-' + Date.now() + '.json');
  await d.saveAs(path);
  const fc = p.waitForEvent('filechooser', { timeout: 15000 });
  await p.locator('#libImport').click({ timeout: 10000 });
  const ch = await fc;
  await ch.setFiles(path);
  // A file that adds nothing new skips the preview, so the Import button is offered only when the file would change a list.
  const ib = p.getByRole('button', { name: /^Import$/ }).first();
  let shown = 0;
  for (let i = 0; i < 10 && !shown; i++) { await p.waitForTimeout(400); shown = await ib.count().catch(() => 0); }
  if (shown) await ib.click({ timeout: 8000 });
  await p.waitForTimeout(2500);
  /* A full backup import re-boots the page: the document that answers is a new one, and the library panel, the clear
     snapshot card and the rest are painted by that boot. The assertions below are about the app that came back, so the
     guard waits for it instead of reading a document that is still loading. */
  try { await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 25000 }); } catch (eWait) {}
  await p.waitForTimeout(800);
  // Round 17392 (w13): this read `.then((t) => t.length >= 0)`, and a length is never negative, so it was true whether
  // the line was there or not. The line has to say the import happened, which is what is read now.
  const importLine = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.match(importLine, /Import|Restor|Nothing new/i, 'the import line names what the import did: ' + JSON.stringify(importLine));
  assert.deepEqual(ids(await lib()), [D, E], 'the import leaves the device queue as it was: the file carries the same two rows');
  assert.ok(await p.evaluate(() => localStorage.getItem('vp-clear-restore.v1')) !== null, 'the import does not touch the clear snapshot');

  // 3. the snapshot still brings back exactly the rows it named
  const chip = p.locator('#clearRestore9378 button', { hasText: /queue/i }).first();
  assert.ok(await chip.count(), 'the restore card still offers the queue back');
  await chip.click({ timeout: 8000 });
  await p.waitForTimeout(1500);
  assert.deepEqual(ids(await lib()), [A, B, C], 'applying it after the import brings back the three rows the snapshot named, not the imported ones');

  console.log('PASS after an import the Clear snapshot still brings back exactly the rows it named, and the import neither drops it nor mixes its rows in');
});
