// Run: node tests/round14563-the-export-names-the-store-it-left-out.browser.cjs
// Round 14563 (w19): when a store cannot be read, the backup line says which store is missing.
//
// Round 14010 named the store for the three loaders that have a refusal flag (notes, moments, lyrics). The other path -
// the loop that reads the settings stores straight from localStorage - still only counts them, so a person who kept
// tags in the app was told "1 saved store could not be read and is not in this file." with no word about which one, and
// no way to know whether their tags, their plan or something else is the thing missing from their only copy.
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
    // a store the export reads through the settings loop, damaged so it cannot be parsed
    localStorage.setItem('vp-plan.v1', 'also broken');
  });
  await boot();
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  const fs = require('fs');
  const [d1] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('libExport').click())]);
  const text = fs.readFileSync(await d1.path(), 'utf8');
  const line = await said();
  assert.ok(text.indexOf('also broken') === -1, 'the damaged store is not carried in the file: ' + JSON.stringify(line));
  const problems = [];
  if (!/could not be read/.test(line)) problems.push('the line did not say a store could not be read: ' + JSON.stringify(line));
  if (!/Weekly plan/.test(line)) problems.push('the line did not name the store that was left out: ' + JSON.stringify(line));
  if (problems.length) {
    console.error('Round 14563: FAIL - the export does not name the store it left out:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the export names the store it left out (' + JSON.stringify(line) + ')');
  process.exit(0);
}).catch((e) => { console.error('Round 14563: FAIL - ' + (e && e.message || e)); process.exit(1); });
