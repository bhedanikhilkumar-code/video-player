// Round 10110: the backup import is one try around the whole merge, and its catch sets "That file could not be read. Use
// a backup file made by this app." - so a throw anywhere after the rows landed reports the file unreadable over a
// library that was in fact restored. Measured with a later section made to throw (the reminders reporter, which the
// handler calls without its own try): the three queued rows were stored and the line called the file unreadable.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await boot();
  await p.evaluate(() => { window.__cap10110 = null; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__cap10110 = t; }); } catch (e) {} return o(b); }; });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__cap10110 !== null, null, { timeout: 20000 });
  const text = await p.evaluate(() => window.__cap10110);
  const j = JSON.parse(text);
  j.queue = [{ id: 'aaaaaaaaaa1', title: 'Row one' }, { id: 'aaaaaaaaaa2', title: 'Row two' }, { id: 'aaaaaaaaaa3', title: 'Row three' }];
  j.settings = j.settings || {};
  j.settings['vp-remind517.v1'] = [{ at: Date.now(), text: 'a reminder' }];
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1')); l.queue = []; localStorage.setItem('vp-library.v1', JSON.stringify(l)); });
  await boot();
  // a later section that throws: the handler calls this reporter without its own try
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); window.__vpRemindReport517 = function () { throw new Error('later section failed'); }; });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j), 'utf8') });
  await p.waitForTimeout(3000);
  const out = await p.evaluate(() => ({
    line: (document.getElementById('libBackupMsg') || {}).textContent.trim(),
    q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.title),
  }));
  assert.deepEqual(out.q, ['Row one', 'Row two', 'Row three'], 'the rows landed before the later section failed: ' + JSON.stringify(out.q));
  assert.doesNotMatch(out.line, /That file could not be read/, 'the file is not called unreadable over a library that was restored: ' + out.line);
  assert.match(out.line, /restored|read/i, 'and the line says what did happen: ' + out.line);
  assert.deepEqual(errors, []);
  console.log('PASS a failure after the rows landed does not report the whole file as unreadable');
}).catch(error => { console.error(error); process.exitCode = 1; });
