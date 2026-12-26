// Run: node tests/round14484-the-restore-names-the-saved-searches.browser.cjs
// Round 14484 (w19): a restore that brings back the saved searches says so.
//
// A saved search is something a person typed and kept. The import counts them into the ledger and then writes the
// clause with matters=false, so the card hides them behind "One more kind of saved data restored." - the same shape
// round 13049 fixed for the bin, 14467 for the downloads and 14480 for the ratings.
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
    localStorage.setItem('vp-saved-searches.v1', JSON.stringify(['lo fi study', 'gujarati bhajan']));
  });
  await boot();
  const ss = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-saved-searches.v1') || 'null'); } catch (e) { return 'unparsable'; } });
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  const fs = require('fs');
  const [d1] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('libExport').click())]);
  const text = fs.readFileSync(await d1.path(), 'utf8');
  assert.ok(JSON.stringify(await ss()) === JSON.stringify(['lo fi study', 'gujarati bhajan']), 'the two saved searches are on the device before the backup');

  await p.evaluate(() => { localStorage.removeItem('vp-saved-searches.v1'); });
  await boot();
  assert.equal(await ss(), null, 'the device holds no saved searches before the import');

  const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), p.click('#libImport')]);
  await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const chip = await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 }).catch(() => null);
  if (chip) await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
  await p.waitForTimeout(2500);

  const after = await ss();
  const line = await said();
  const problems = [];
  if (!Array.isArray(after) || after.length !== 2) problems.push('the restore did not bring the saved searches back: ' + JSON.stringify(after));
  if (!/Saved searches restored: 2\./.test(line)) problems.push('the card did not name the saved searches with their count: ' + JSON.stringify(line));
  if (problems.length) {
    console.error('Round 14484: FAIL - the restore does not name the saved searches it brought back:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the restore names the saved searches (' + JSON.stringify(line) + ')');
  process.exit(0);
}).catch((e) => { console.error('Round 14484: FAIL - ' + (e && e.message || e)); process.exit(1); });
