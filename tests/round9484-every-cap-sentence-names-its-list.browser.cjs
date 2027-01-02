// Round 9484: "Not added because the list holds 50 at most: " was the one cap sentence in the app that named no list,
// and it was used for the queue, for Watch later, for both together, and for a playlist's own dropped videos. The queue
// and Watch later both cap at 50, so a person reading it could not tell which list the number belonged to. Measured on
// a backup of 60 queue rows and 300 Watch later rows: "Imported 50 queued, 0 favourites and 0 playlists. Watch later
// restored: 50. Not added because the list holds 50 at most: 260." - the queue's ten dropped rows unnamed, and the 260
// attributable to either list.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const exportBackup = async () => {
    await p.evaluate(() => { window.__cap9484 = null; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__cap9484 = t; }); } catch (e) {} return o(b); }; });
    await p.evaluate(() => document.getElementById('libExport').click());
    await p.waitForFunction(() => window.__cap9484 !== null, null, { timeout: 20000 });
    return p.evaluate(() => window.__cap9484);
  };
  const importBackup = async text => {
    await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
    await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
    await p.waitForTimeout(2500);
    return p.evaluate(() => ({
      line: (document.getElementById('libBackupMsg') || {}).textContent.trim(),
      q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length,
      later: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).length,
    }));
  };
  const rows = (prefix, n) => { const out = []; for (let i = 0; i < n; i++) out.push({ id: (prefix + i + 'xxxxxxxxxx').slice(0, 11), title: prefix + ' ' + i }); return out; };
  const fresh = () => p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });

  await fresh();
  await boot();
  const base = await exportBackup();

  // Both lists over the cap in one import: two facts, each naming its own list.
  const both = JSON.parse(base); both.queue = rows('q', 60); both.later = rows('w', 300);
  await fresh();
  await boot();
  const saidBoth = await importBackup(JSON.stringify(both));
  assert.equal(saidBoth.q, 50, 'the queue fills to its cap: ' + saidBoth.q);
  assert.equal(saidBoth.later, 50, 'and Watch later to its: ' + saidBoth.later);
  assert.match(saidBoth.line, /Not added because the queue is full at 50: 10\./, 'the queue names itself and its number: ' + saidBoth.line);
  assert.match(saidBoth.line, /Not added because Watch later is full at 50: 250\./, 'Watch later names itself and its number: ' + saidBoth.line);
  assert.doesNotMatch(saidBoth.line, /the list holds 50 at most/, 'and nothing says "the list" any more: ' + saidBoth.line);

  // Only the queue over its cap: one sentence, and it is the queue's.
  const qOnly = JSON.parse(base); qOnly.queue = rows('q', 60); qOnly.later = rows('w', 5);
  await fresh();
  await boot();
  const saidQ = await importBackup(JSON.stringify(qOnly));
  assert.match(saidQ.line, /Not added because the queue is full at 50: 10\./, 'the queue alone is named: ' + saidQ.line);
  assert.doesNotMatch(saidQ.line, /Watch later is full/, 'and Watch later is not named when it did not overflow: ' + saidQ.line);

  // Only Watch later over its cap.
  const lOnly = JSON.parse(base); lOnly.queue = rows('q', 5); lOnly.later = rows('w', 300);
  await fresh();
  await boot();
  const saidL = await importBackup(JSON.stringify(lOnly));
  assert.match(saidL.line, /Not added because Watch later is full at 50: 250\./, 'Watch later alone is named: ' + saidL.line);
  assert.doesNotMatch(saidL.line, /the queue is full/, 'and the queue is not named when it did not overflow: ' + saidL.line);

  assert.deepEqual(errors, []);
  console.log('PASS every cap sentence on the backup import names its own list, and each list speaks only when it overflowed');
}).catch(error => { console.error(error); process.exitCode = 1; });
