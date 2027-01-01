// GUARD-BUDGET: 120 s
// Round 10111: re-importing the app's own export into a library that already holds it said "Imported 0 queued, 0
// favourites and 0 playlists." - a row of zeros that reads as if the file was worthless, when the truth is that the
// library already matched it. The app already carries the sentence for this case ("Nothing new was added to your lists
// - this library already held every row in that file."), and it was reached only for a file with no settings in it.
// Every backup the app writes carries settings, so the sentence a real re-import needs was never the one it got.
//
// Round 17277 repair (w6): this guard used to drive the second import with a bare setInputFiles on the same path. That
// never reached the app: the first import restores settings and reloads the page 1.2 s later, and the second import's
// own preview dialog ("It also replaces this device's settings. Nothing changes until you confirm.") was left standing
// unanswered - so the guard read the first import's line back and called it a re-import. Measured on the base with the
// dialog answered: the second import says "Imported 0 queued, 0 favourites and 0 playlists. Press Alt+Z to undo it.
// Settings restored. Reloading to apply..." over a store of the same three rows.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp10111-'));
  const file = path.join(dir, 'backup.json');
  fs.writeFileSync(file, text);
  // a fresh library, then the file imported once: every row is new, so the counts are the honest answer
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  const line = () => p.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const rows = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.title));
  // The app's own two-step import: the file goes in, the preview dialog counts what would land, and Import answers it.
  const importOnce = async () => {
    await p.setInputFiles('#libImportFile', file);
    await p.waitForTimeout(500);
    if (await p.evaluate(() => !!document.getElementById('vpAskBg'))) await p.evaluate(() => { const b = document.querySelectorAll('#vpAskBg .vp-ask-row button'); b[b.length - 1].click(); });
  };
  // The reload that follows a settings restore is what erased the old guard's second import, so the navigation is
  // caught here, before the click that causes it.
  const reloaded = p.waitForEvent('framenavigated', { timeout: 20000 }).catch(() => {});
  await importOnce();
  await p.waitForFunction(() => /Imported 3 queued/.test((document.getElementById('libBackupMsg') || {}).textContent || ''), null, { timeout: 10000 });
  assert.deepEqual(await rows(), ['Row one', 'Row two', 'Row three'], 'the first import lands the rows: ' + JSON.stringify(await rows()));
  await reloaded;
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(500);
  // the same file a second time, over a library that already holds every row in it
  await importOnce();
  await p.waitForFunction(() => /already held|nothing new/i.test((document.getElementById('libBackupMsg') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
  const after = await p.evaluate(() => ({
    line: ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.title),
  }));
  assert.deepEqual(after.q, ['Row one', 'Row two', 'Row three'], 'and the store is still right: ' + JSON.stringify(after.q));
  assert.doesNotMatch(after.line, /Imported 0 queued/, 'a re-import is not a row of zeros over a library that already holds the file: ' + after.line);
  assert.match(after.line, /already held|nothing new/i, 'it says the library already held what the file carried: ' + after.line);
  assert.match(after.line, /Settings restored/, 'and still says what the settings half of the file did: ' + after.line);
  assert.deepEqual(errors, []);
  console.log('PASS a re-import of the app\'s own export says the library already held it (' + after.line.slice(0, 90) + ')');
}).catch(error => { console.error(error); process.exitCode = 1; });
