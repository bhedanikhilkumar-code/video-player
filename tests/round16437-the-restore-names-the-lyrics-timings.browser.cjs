// GUARD-BUDGET: 120 s
// Round 16437: the import line names the lyrics timings it restores.
//
// Measured on the tree at 16433: a backup carrying timed lyrics for two videos imported as
// "Imported 2 queued, 0 favourites and 0 playlists. History restored: 1. Restore points
// restored: 1. One more kind of saved data restored. Settings restored." - the timings came
// back and the card never said so. Every other kind a person builds is named on that line
// (History, Restore points, Notes, the shelf, the bin), and rounds 10155 and 13049 settled
// the rule: a list a person builds is named on the card, in its own words.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const A = 'aaaaaaaaaaa';
const B = 'bbbbbbbbbbb';
const VID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1300);

  // a real backup of this app, then the timings for two videos put into it
  const file = path.join(os.tmpdir(), 'round16437-' + process.pid + '.json');
  const dl = await Promise.all([p.waitForEvent('download'), p.click('#libExport')]).then((x) => x[0]);
  await dl.saveAs(file);
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  doc.lyricSync = { [A]: [0, 30, 60], [B]: [0, 40] };
  doc.lyrics = { [A]: 'LA1\nLA2\nLA3', [B]: 'LB1\nLB2' };
  const f2 = path.join(os.tmpdir(), 'round16437-sync-' + process.pid + '.json');
  fs.writeFileSync(f2, JSON.stringify(doc));

  await p.setInputFiles('#libImportFile', f2);
  for (let i = 0; i < 40; i++) {
    const clicked = await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg');
      if (!bg) return false;
      const shown = (bg.matches && bg.matches(':popover-open')) || getComputedStyle(bg).display !== 'none';
      if (!shown) return false;
      const yes = [...bg.querySelectorAll('button')].find((x) => /^Import$/i.test((x.textContent || '').trim()));
      if (yes) { yes.click(); return true; }
      return false;
    }).catch(() => false);
    if (clicked) break;
    await p.waitForTimeout(150);
  }
  let line = '';
  for (let i = 0; i < 60; i++) {
    try { line = await p.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim()); } catch (e) { line = ''; }
    if (/^Imported |^Nothing /.test(line)) break;
    await p.waitForTimeout(150);
  }

  // premise: the timings really did come back
  const sync = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lyr-sync.v1') || 'null'); } catch (e) { return 'THREW'; } });
  assert.ok(sync && sync[A] && sync[A].length === 3, 'the premise: the timings for A are on the device, got: ' + JSON.stringify(sync).slice(0, 120));

  assert.match(line, /Lyrics sync restored: 2/, 'the line names the timings it restored, got: ' + JSON.stringify(line));
  assert.doesNotMatch(line, /One more kind of saved data restored/i, 'and does not hide them behind "one more kind", got: ' + JSON.stringify(line));
  assert.deepEqual(errors, []);
  console.log('PASS round 16437: the restore names the lyrics timings it brought back');
}).catch((e) => { console.error('FAIL: ' + String((e && e.message) || e)); process.exitCode = 1; });
