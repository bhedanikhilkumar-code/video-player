// Run: node tests/round7663-check-backup-counts-what-it-says.browser.cjs
// Round 7663: "Check backup" counted videos that hold moments and practice loops, while the export summary and
// the restore line count the moments and the loops themselves. One file read "Moments included: 4" on export and
// "Moments 2" in the check, for the same file, minutes apart.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb';
  const file = '/tmp/round7663-backup.json';
  fs.writeFileSync(file, JSON.stringify({ app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: [], favourites: [], later: [], playlists: [],
    moments: { [A]: [{ t: 5, name: 'one' }, { t: 9, name: 'two' }, { t: 12, name: 'three' }], [B]: [{ t: 3, name: 'four' }] },
    practiceLoops: { [A]: [{ name: 'l1', a: 1, b: 4 }, { name: 'l2', a: 6, b: 9 }], [B]: [{ name: 'l3', a: 2, b: 3 }] },
    notes: {}, lyrics: {}, lyricSync: {}, history: [], stats: null, channels: [], chanSpeeds: {}, chanQuals: {},
    chanVols: {}, chanCcs: {}, ratings: {}, dlHistory: [], bin: [], settings: {} }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  // Check backup on the file: 4 moments across 2 videos, 3 loops across 2 videos
  await p.setInputFiles('#libCheckFile', file);
  await p.waitForTimeout(1200);
  const chk = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.match(chk, /Moments 4\b/, 'the check counts the 4 moments, not the 2 videos holding them; it said ' + JSON.stringify(chk.slice(0, 240)));
  assert.match(chk, /Practice loops 3\b/, 'the check counts the 3 loops, not the 2 videos holding them; it said ' + JSON.stringify(chk.slice(0, 240)));
  // Import the same file and compare the restore line
  await p.evaluate(() => {
    sessionStorage.removeItem('imp7663');
    const keep = t => { try { sessionStorage.setItem('imp7663', t); } catch (e) {} };
    setInterval(() => { const e = document.getElementById('libBackupMsg'); if (e && e.textContent) keep(e.textContent); }, 100);
  });
  await p.setInputFiles('#libImportFile', file);
  await p.waitForTimeout(900);
  for (let i = 0; i < 20; i++) {
    let hit = false;
    try { hit = await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg'); if (!bg) return false;
      const btns = Array.prototype.slice.call(bg.querySelectorAll('button'));
      const ok = btns.filter(b => (b.textContent || '').trim() === 'Import')[0] || btns[btns.length - 1];
      if (ok) { ok.click(); return true; } return false;
    }); } catch (e) { break; }
    if (hit) break;
    await p.waitForTimeout(150);
  }
  await p.waitForTimeout(2500);
  const msg = await p.evaluate(() => sessionStorage.getItem('imp7663') || '');
  assert.match(msg, /Moments restored: 4\./, 'the restore line counts the same 4 moments; it said ' + JSON.stringify(msg.slice(0, 300)));
  // the loop count is one of the kinds folded into "one more kind" on the visible line, so read the ledger the
  // restore keeps on the device - the same line the Storage check shows
  const ledger = await p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''; } catch (e) { return ''; } });
  assert.match(ledger, /Practice loops restored: 3\./, 'the restore counts the same 3 loops the export and the check count; the ledger said ' + JSON.stringify(ledger.slice(0, 300)));
  assert.deepEqual(errors, []);
  console.log('PASS the check and the restore count the same moments and loops the export counts');
}).catch(e => { console.error(e); process.exitCode = 1; });
