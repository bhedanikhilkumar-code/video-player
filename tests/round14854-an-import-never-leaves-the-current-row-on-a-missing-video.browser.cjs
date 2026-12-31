// Round 16800 (w14): index.html's Label-in-Name pass puts a control's visible words in front of its aria-label, so an
// accessible name anchored with ^ matches only while the button carries no label - a guard that passes today and races
// red tomorrow. The match is anchored at the end (or not anchored) so both shapes answer.
/* Round 14854 (w3-storage): after a backup import the current row is always a video the queue really holds. */
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p }) => {
  const fixture = path.join(__dirname, 'fixtures', 'round14854-backup-two-queued.json');
  const file = JSON.parse(require('fs').readFileSync(fixture, 'utf8'));
  const FILE_IDS = file.queue.map((r) => r.id);
  const POS = file.queuePos;
  const DEV = 'kJQP7kiw5Fk';
  const lib = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) { return {}; } });
  const ids = (l) => (Array.isArray(l.queue) ? l.queue.map((r) => r && r.id) : []);

  async function importFile() {
    p.on('dialog', (d) => d.accept().catch(() => {}));
    const fc = p.waitForEvent('filechooser', { timeout: 15000 });
    await p.locator('#libImport').click({ timeout: 10000 });
    const chooser = await fc;
    await chooser.setFiles(fixture);
    await p.waitForTimeout(900);
    const b = p.getByRole('button', { name: /Import$/ }).first();
    assert.ok(await b.count(), 'the import preview offers its Import button');
    await b.click({ timeout: 8000 });
    await p.waitForTimeout(2500);
  }

  // 1. a plain merge: the file's rows join the queue, and the current row is the file's own position - a row the queue holds
  await p.evaluate(({ DEV }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: DEV, title: 'mine' }], favs: [], later: [], hist: [], qcur: DEV }));
    localStorage.setItem('vp-clear-restore.v1', JSON.stringify({ queue: { at: Date.now(), total: 1, rows: [{ id: DEV }], extra: { qPos: 0, qAfter: -1 } } }));
  }, { DEV });
  await p.reload({ waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await importFile();
  let l = await lib();
  let q = ids(l);
  for (const id of FILE_IDS) assert.ok(q.indexOf(id) >= 0, 'the file row ' + id + ' is in the queue after the import');
  assert.equal(q.length, 3, 'the device row and the two file rows are all in the queue');
  assert.ok(q.indexOf(l.qcur) >= 0, 'the current row is a video the queue holds (it is ' + l.qcur + ')');
  assert.equal(l.qcur, POS, 'with every file row added, the file\'s own position is taken');
  assert.ok(await p.evaluate(() => localStorage.getItem('vp-clear-restore.v1')) !== null, 'the clear-undo snapshot is not touched by the import');

  // 2. a queue at its cap: the file's rows do not fit, so the current row must stay on a row the queue still holds
  await p.evaluate(({ DEV }) => {
    const rows = [];
    for (let i = 0; i < 49; i++) rows.push({ id: ('cap' + i + 'xxxxxxxxxx').slice(0, 11), title: 'cap ' + i });
    rows[0] = { id: DEV, title: 'mine' };
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [], qcur: DEV }));
  }, { DEV });
  await p.reload({ waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await importFile();
  l = await lib();
  q = ids(l);
  assert.equal(q.length, 50, 'the queue is at its cap of 50 rows');
  assert.ok(q.indexOf(l.qcur) >= 0, 'a queue at its cap still leaves the current row on a video it holds (it is ' + l.qcur + ')');
  assert.notEqual(l.qcur, POS, 'the file position is not taken when that row was never added');

  console.log('PASS after a backup import the current row is always a video the queue holds, the file position is taken only when its row came in, and the clear-undo snapshot survives');
});
