// Run: node tests/round14480-the-restore-names-the-ratings.browser.cjs
// Round 14480 (w19): a restore that brings back the star ratings says so.
//
// Ratings are a person's own work: two stars set by hand on two videos. The import counts them (`rtn`) and then writes
// the clause with matters=false, so the card hides them behind "One more kind of saved data restored." - the same shape
// round 13049 fixed for the Recently removed bin and round 14467 for the recent downloads. The rule this guard holds:
// a restore that puts ratings back names them, with the count.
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
    localStorage.setItem('vp-rate.v1', JSON.stringify({ aaaaaaaaaaa: 5, bbbbbbbbbbb: 3 }));
  });
  await boot();
  const rate = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-rate.v1') || '{}'); } catch (e) { return 'unparsable'; } });
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  const fs = require('fs');
  const [d1] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('libExport').click())]);
  const text = fs.readFileSync(await d1.path(), 'utf8');
  assert.ok(text.indexOf('aaaaaaaaaaa') !== -1, 'the backup carries the ratings it was taken with');

  // the device holds no ratings, so the restore is what puts them back
  await p.evaluate(() => { localStorage.setItem('vp-rate.v1', JSON.stringify({})); });
  await boot();
  assert.deepEqual(await rate(), {}, 'the device holds no ratings before the import');

  const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), p.click('#libImport')]);
  await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const chip = await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 }).catch(() => null);
  if (chip) await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
  await p.waitForTimeout(2500);

  const after = await rate();
  const line = await said();
  const problems = [];
  if (Object.keys(after).length !== 2) problems.push('the restore did not bring the ratings back: ' + JSON.stringify(after));
  if (!/Ratings restored: 2\./.test(line)) problems.push('the card did not name the ratings with their count: ' + JSON.stringify(line));
  if (problems.length) {
    console.error('Round 14480: FAIL - the restore does not name the ratings it brought back:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the restore names the ratings (' + JSON.stringify(line) + ')');
  process.exit(0);
}).catch((e) => { console.error('Round 14480: FAIL - ' + (e && e.message || e)); process.exit(1); });
