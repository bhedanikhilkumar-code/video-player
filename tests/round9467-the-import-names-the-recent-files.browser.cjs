// Round 9467: the backup carries the recent local files and the positions saved for them, and the import line named
// neither. Measured before the fix: a backup holding two recent files and two positions restored both stores (125 and
// 38 characters) while the line said "Imported 0 queued, 0 favourites and 0 playlists." - the shape round 9460 fixed
// for the media stores, one store pair over.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'file:///a.mp4': { name: 'a.mp4', at: Date.now(), dur: 300 }, 'file:///b.mp4': { name: 'b.mp4', at: Date.now() - 1000, dur: 120 } }));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ 'file:///a.mp4': 42, 'file:///b.mp4': 7 }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const exportText = async () => {
    await p.evaluate(() => { window.__c9467 = null; if (!window.__p9467) { window.__p9467 = 1; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__c9467 = t; }); } catch (e) {} return o(b); }; } });
    await p.evaluate(() => document.getElementById('libExport').click());
    await p.waitForFunction(() => window.__c9467 !== null, null, { timeout: 20000 });
    return p.evaluate(() => window.__c9467);
  };
  const importText = async text => {
    await p.evaluate(t => { const dt = new DataTransfer(); dt.items.add(new File([t], 'backup.json', { type: 'application/json' })); const inp = document.getElementById('libImportFile'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); }, text);
    await p.waitForTimeout(3500);
    return p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent.trim());
  };

  await seed();
  await boot();
  const text = await exportText();
  await p.evaluate(() => { localStorage.removeItem('vp-lphist.v1'); localStorage.removeItem('vp-lp-pos.v1'); });
  await boot();
  const said = await importText(text);
  assert.match(said, /Recent local files restored: 2\./, 'the recent files are named (' + said + ')');
  assert.match(said, /Saved positions for local files restored: 2\./, 'and their positions (' + said + ')');
  const back = await p.evaluate(() => ({ h: JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}'), p: JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}') }));
  assert.equal(Object.keys(back.h).length, 2, 'both recent files came back');
  assert.equal(Object.keys(back.p).length, 2, 'both positions came back');

  // A backup that carried neither store must say nothing about them rather than report a zero.
  const bareObj = JSON.parse(text), bareBag = bareObj.settings || bareObj;
  delete bareBag['vp-lphist.v1']; delete bareBag['vp-lp-pos.v1'];
  const bare = JSON.stringify(bareObj);
  await p.evaluate(() => { localStorage.removeItem('vp-lphist.v1'); localStorage.removeItem('vp-lp-pos.v1'); });
  await boot();
  const quiet = await importText(bare);
  assert.equal(/Recent local files restored/.test(quiet), false, 'no line when the file carried none (' + quiet + ')');
  assert.equal(/Saved positions for local files restored/.test(quiet), false, 'no positions line either (' + quiet + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the import names the recent local files and their positions, and says nothing when the file held neither');
}).catch(error => { console.error(error); process.exitCode = 1; });
