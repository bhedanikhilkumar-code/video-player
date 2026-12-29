// Round 10111: re-importing the app's own export into a library that already holds it said "Imported 0 queued, 0
// favourites and 0 playlists." - a row of zeros that reads as if the file was worthless, when the truth is that the
// library already matched it. The all-zero sentence that exists ("Nothing new to import") cannot cover this case
// because it also requires that no setting landed, and a backup carries settings. Measured on the base: the first
// import said "Imported 3 queued, 0 favourites and 0 playlists. One more kind of saved data restored." and the second
// said "Imported 0 queued, 0 favourites and 0 playlists." over a store that was already correct.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaa1', title: 'Row one' }, { id: 'aaaaaaaaaa2', title: 'Row two' }, { id: 'aaaaaaaaaa3', title: 'Row three' }],
      favs: [], hist: [], later: [],
    }));
  });
  await boot();
  await p.evaluate(() => { window.__cap10111 = null; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__cap10111 = t; }); } catch (e) {} return o(b); }; });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__cap10111 !== null, null, { timeout: 20000 });
  const text = await p.evaluate(() => window.__cap10111);
  // a fresh library, then the file imported once: every row is new, so the counts are the honest answer
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
  const buf = () => ({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
  await p.setInputFiles('#libImportFile', buf());
  await p.waitForTimeout(3000);
  let out = await p.evaluate(() => ({ line: (document.getElementById('libBackupMsg') || {}).textContent.trim(), q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.title) }));
  assert.deepEqual(out.q, ['Row one', 'Row two', 'Row three'], 'the first import lands the rows: ' + JSON.stringify(out.q));
  assert.match(out.line, /Imported 3 queued/, 'and counts them: ' + out.line);
  // the same file a second time, over a library that already holds every row in it
  await p.setInputFiles('#libImportFile', buf());
  await p.waitForTimeout(3000);
  out = await p.evaluate(() => ({ line: (document.getElementById('libBackupMsg') || {}).textContent.trim(), q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.title) }));
  assert.deepEqual(out.q, ['Row one', 'Row two', 'Row three'], 'and the store is still right: ' + JSON.stringify(out.q));
  assert.doesNotMatch(out.line, /Imported 0 queued/, 'a re-import is not a row of zeros over a library that already holds the file: ' + out.line);
  assert.match(out.line, /already held|nothing new/i, 'it says the library already held what the file carried: ' + out.line);
  assert.deepEqual(errors, []);
  console.log('PASS a re-import of the app\'s own export says the library already held it');
}).catch(error => { console.error(error); process.exitCode = 1; });
