// Round 12836 (w3-storage): the recent files list holds 40 rows, and the import is the one path that could leave it holding
// more. The writer that records an open trims to 40 and names the file it forgot (round 9442), but the import wrote the
// store exactly as the file carried it: a backup holding 45 recent files landed 45 rows in a 40-row list and the result
// line said "Recent local files restored: 45." The next open then forgot five of them, in a message about opening a file.
//
// The test asks by what the device holds and what the person reads: 45 rows go in, 40 stay, the five that did not fit are
// the five least recently opened, and the result line names them beside the count that landed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({}));
  });
  await boot();
  await p.evaluate(() => { window.__capR = null; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__capR = t; }); } catch (e) {} return o(b); }; });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__capR !== null, null, { timeout: 20000 });
  const j = JSON.parse(await p.evaluate(() => window.__capR));
  const rows = {};
  for (let i = 1; i <= 45; i++) rows['file-' + i + '.mp4'] = { p: i, t: 1000 + i, d: 600 };
  j.settings = j.settings || {};
  // the store rides the backup twice - in the settings block and as a validated raw key - and the raw key is the write
  // that lands last, so a real backup carries the same rows in both places.
  j.settings['vp-lphist.v1'] = rows;
  j.settings.rawKeys = j.settings.rawKeys || {};
  j.settings.rawKeys['vp-lphist.v1'] = JSON.stringify(rows);
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j), 'utf8') });
  await p.waitForTimeout(3500);
  const out = await p.evaluate(() => {
    const m = JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}');
    return { n: Object.keys(m).length, keys: Object.keys(m), line: (document.getElementById('libBackupMsg') || {}).textContent.trim() };
  });
  assert.equal(out.n, 40, 'the recent files list holds its own 40 after an import, not the file\'s 45; it holds ' + out.n);
  assert.ok(out.keys.indexOf('file-1.mp4') < 0 && out.keys.indexOf('file-5.mp4') < 0, 'the five least recently opened files are the ones that did not fit');
  assert.ok(out.keys.indexOf('file-6.mp4') >= 0 && out.keys.indexOf('file-45.mp4') >= 0, 'the 40 most recently opened files all came back');
  assert.match(out.line, /recent files list is full at 40: 5/, 'the result line names the five that did not fit; it reads ' + JSON.stringify(out.line));
  // Round 16011 (w3-storage): one merge is named once now - round 14435's sentence is the one that says what came
  // back, and this guard pinned the other one, which the same import used to say back to back with it.
  assert.match(out.line, /Local file history restored: 40/, 'and still says what landed; it reads ' + JSON.stringify(out.line));
  assert.deepEqual(errors, []);
  console.log('PASS an import keeps the recent files list at its own 40 and names the rest');
}).catch(error => { console.error(error); process.exitCode = 1; });
