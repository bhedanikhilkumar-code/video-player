// Run: node tests/round14540-the-restore-names-the-restore-points.browser.cjs
// Round 14540 (w19): a restore that brings back the restore points and the links saved while offline says so.
//
// Both are things a person made on purpose - the saved snapshots the card offers as a safety net, and the links kept
// when there was no connection. The import counts both and writes both clauses with matters=false, so the card hides
// them behind "2 more kinds of saved data restored." - the shape rounds 13049, 14467, 14480, 14484 and 14527 fixed for
// the bin, the downloads, the ratings, the saved searches and the channels.
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const KEYS = ['vp-restorepoints.v1', 'vp-offline-links.v1'];
  await p.evaluate((KEYS) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts: 1798185000000, kind: 'auto', d: { queue: [] } }, { ts: 1798184000000, kind: 'auto', d: { queue: [] } }]));
    localStorage.setItem('vp-offline-links.v1', JSON.stringify([{ id: 'aaaaaaaaaaa', at: 1798185000000 }, { id: 'bbbbbbbbbbb', at: 1798184000000 }]));
  }, KEYS);
  await boot();
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  const held = () => p.evaluate((KEYS) => { const o = {}; KEYS.forEach((k) => { try { o[k] = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { o[k] = 'bad'; } }); return o; }, KEYS);
  const fs = require('fs');
  const [d1] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('libExport').click())]);
  const text = fs.readFileSync(await d1.path(), 'utf8');
  assert.ok(text.indexOf('bbbbbbbbbbb') !== -1, 'the backup carries the rows it was taken with');

  await p.evaluate((KEYS) => { KEYS.forEach((k) => localStorage.removeItem(k)); }, KEYS);
  await boot();
  const before = await held();
  assert.equal(before['vp-restorepoints.v1'], null, 'the device holds no restore points before the import');

  const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), p.click('#libImport')]);
  await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const chip = await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 }).catch(() => null);
  if (chip) await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
  await p.waitForTimeout(2500);

  const after = await held();
  const line = await said();
  const problems = [];
  if (!Array.isArray(after['vp-restorepoints.v1']) || after['vp-restorepoints.v1'].length !== 2) problems.push('the restore did not bring the restore points back: ' + JSON.stringify(after['vp-restorepoints.v1']));
  if (!Array.isArray(after['vp-offline-links.v1']) || after['vp-offline-links.v1'].length !== 2) problems.push('the restore did not bring the offline links back: ' + JSON.stringify(after['vp-offline-links.v1']));
  if (!/Restore points restored: 2\./.test(line)) problems.push('the card did not name the restore points: ' + JSON.stringify(line));
  if (!/Links saved while offline restored: 2\./.test(line)) problems.push('the card did not name the links saved while offline: ' + JSON.stringify(line));
  if (problems.length) {
    console.error('Round 14540: FAIL - the restore does not name the restore points and the offline links:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the restore names the restore points and the offline links (' + JSON.stringify(line) + ')');
  process.exit(0);
}).catch((e) => { console.error('Round 14540: FAIL - ' + (e && e.message || e)); process.exit(1); });
