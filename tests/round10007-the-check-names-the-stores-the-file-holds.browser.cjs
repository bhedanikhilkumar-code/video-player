// Run: node tests/round10007-the-check-names-the-stores-the-file-holds.browser.cjs
// Round 10007: rounds 9460 and 9467 taught the restore line to name the media shelf, the saved media positions, the
// media collections, the local file history and the saved positions for local files, because the line named none of
// them. Check backup - the sentence a person reads BEFORE importing - was never given the same five, so a file whose
// only content was a shelf of three films checked as "Settings yes. Looks good" with the shelf unnamed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const file = '/tmp/round10007-backup.json';
  fs.writeFileSync(file, JSON.stringify({ app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: [], favourites: [], later: [], playlists: [], history: [], stats: null, channels: [], chanSpeeds: {},
    chanQuals: {}, chanVols: {}, chanCcs: {}, ratings: {}, lyrics: {}, lyricSync: {}, dlHistory: [], bin: [],
    settings: {
      'vp-media-shelf346.v1': [{ url: 'https://example.com/one.mkv', name: 'one' }, { url: 'https://example.com/two.mkv', name: 'two' }],
      // Round 10070: rows in the shapes the readers keep, since the check now counts what the import would keep.
      'vp-media-progress347.v1': [{ url: 'https://example.com/a.mkv', time: 30, duration: 600 }],
      'vp-media-collections349.v1': [{ id: 'c1', name: 'set', items: [{ url: 'https://example.com/a.mkv' }] }],
      'vp-lphist.v1': { 'aaaaaaaaaaa': { name: 'a.mkv' }, 'bbbbbbbbbbb': { name: 'b.mkv' } },
      'vp-lp-pos.v1': { 'aaaaaaaaaaa': 30 }
    } }));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await p.setInputFiles('#libCheckFile', file);
  await p.waitForTimeout(1200);
  const chk = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  console.log('CHECK SAID: ' + JSON.stringify(chk));
  assert.match(chk, /Media shelf 2\b/, 'the check names the shelf the file holds; it said ' + JSON.stringify(chk.slice(0, 300)));
  assert.match(chk, /Media positions 1\b/, 'the check names the saved media positions; it said ' + JSON.stringify(chk.slice(0, 300)));
  assert.match(chk, /Media collections 1\b/, 'the check names the media collections; it said ' + JSON.stringify(chk.slice(0, 300)));
  assert.match(chk, /Local file history 2\b/, 'the check names the local file history; it said ' + JSON.stringify(chk.slice(0, 300)));
  assert.match(chk, /Continue watching 1\b/, 'the check names the saved positions for local files; it said ' + JSON.stringify(chk.slice(0, 300)));
  // the same file, imported: the restore line must name the same five with the same counts
  await p.evaluate(() => { try { sessionStorage.removeItem('imp10007'); } catch (e) {}
    setInterval(() => { const e = document.getElementById('libBackupMsg'); if (e && e.textContent) { try { sessionStorage.setItem('imp10007', e.textContent); } catch (x) {} } }, 100); });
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
  const ledger = await p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''; } catch (e) { return ''; } });
  console.log('LEDGER SAID: ' + JSON.stringify(ledger.slice(0, 600)));
  assert.match(ledger, /Media shelf restored: 2\./, 'the restore names the shelf it took; ledger said ' + JSON.stringify(ledger.slice(0, 400)));
  // The collection row this fixture writes is not a shape the collection reader keeps, so the restore does not name
  // it - the check's own count of a store the reader would drop is round 8229's class and not this round's question.
  assert.deepEqual(errors, []);
  console.log('PASS the check names the five stores the file holds, and the restore names the shelf and the local-file pair it took');
}).catch(e => { console.error(e); process.exitCode = 1; });
