// Run: node tests/round14557-the-restore-names-the-scratch-pad.browser.cjs
// Round 14557 (w19): a restore that brings the scratch pad back says so.
//
// The scratch pad rides the backup (the export line already says "Scratch pad included.") and the import puts it back,
// but the clause is written with matters=false, so the card hides it behind "One more kind of saved data restored." -
// the shape rounds 13049, 14467, 14480, 14484, 14527 and 14540 fixed for every other list on this card.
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
    // the app keeps the scratch pad as a JSON-encoded string
    localStorage.setItem('vp-scratch.v1', JSON.stringify('remember this line'));
  });
  await boot();
  const scr = () => p.evaluate(() => localStorage.getItem('vp-scratch.v1'));
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  const fs = require('fs');
  const [d1] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('libExport').click())]);
  const text = fs.readFileSync(await d1.path(), 'utf8');
  assert.ok(text.indexOf('remember this line') !== -1, 'the backup carries the scratch pad text');
  const exportLine = await said();
  assert.ok(/Scratch pad included\./.test(exportLine), 'the export says the scratch pad is in the file: ' + JSON.stringify(exportLine));

  await p.evaluate(() => { localStorage.removeItem('vp-scratch.v1'); });
  await boot();
  assert.equal(await scr(), null, 'the device holds no scratch pad before the import');

  const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), p.click('#libImport')]);
  await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const chip = await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 }).catch(() => null);
  if (chip) await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
  await p.waitForTimeout(2500);

  const after = await scr();
  const line = await said();
  const problems = [];
  if (typeof after !== 'string' || after.indexOf('remember this line') === -1) problems.push('the restore did not bring the scratch pad back: ' + JSON.stringify(after));
  if (!/Scratch pad restored\./.test(line)) problems.push('the card did not name the scratch pad: ' + JSON.stringify(line));
  if (problems.length) {
    console.error('Round 14557: FAIL - the restore does not name the scratch pad it brought back:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the restore names the scratch pad (' + JSON.stringify(line) + ')');
  process.exit(0);
}).catch((e) => { console.error('Round 14557: FAIL - ' + (e && e.message || e)); process.exit(1); });
