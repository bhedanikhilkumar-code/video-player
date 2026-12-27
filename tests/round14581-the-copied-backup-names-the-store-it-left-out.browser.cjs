// Run: node tests/round14581-the-copied-backup-names-the-store-it-left-out.browser.cjs
// Round 14581 (w19): the copied backup says which store it could not read, the way the downloaded one does.
//
// The copy chip builds the same file as the download and is the path people use to move a backup to a new phone. It
// said only "Backup copied - paste it anywhere to keep it safe." - so a store the browser refused to read was missing
// from the copy with no word at all, while the download line named it (rounds 11327, 14010 and 14563).
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    // a store the backup builder reads through the settings loop, damaged so it cannot be parsed
    localStorage.setItem('vp-plan.v1', 'also broken');
  });
  await boot();
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  await p.click('#libCopyBackup');
  await p.waitForTimeout(1500);
  const line = await said();
  const problems = [];
  if (!/Backup copied/.test(line)) problems.push('the copy chip did not say it copied: ' + JSON.stringify(line));
  if (!/could not be read/.test(line)) problems.push('the copy line did not say a store could not be read: ' + JSON.stringify(line));
  if (!/Weekly plan/.test(line)) problems.push('the copy line did not name the store that was left out: ' + JSON.stringify(line));
  if (problems.length) {
    console.error('Round 14581: FAIL - the copied backup does not name the store it left out:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the copied backup names the store it left out (' + JSON.stringify(line) + ')');
  process.exit(0);
}).catch((e) => { console.error('Round 14581: FAIL - ' + (e && e.message || e)); process.exit(1); });
