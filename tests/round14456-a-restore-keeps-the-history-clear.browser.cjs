// Run: node tests/round14456-a-restore-keeps-the-history-clear.browser.cjs
// Round 14456 (w19): a restore after a clear keeps the history clear too.
//
// Round 14417 gave the queue, favourites and Watch later the rule "a clear is a decision, and a backup taken before it
// must not quietly undo it - and the import says what the clear took". History was left out of that list: clearing the
// history and importing an older backup put the cleared rows back and answered "History restored: 2." as if nothing
// had happened. This guard holds the same rule for the history, and holds the no-clear case unchanged.
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const row = (id, ts) => ({ id: id, title: '', ts: ts });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [row('aaaaaaaaaaa'), row('bbbbbbbbbbb')], favs: [], later: [],
      hist: [row('aaaaaaaaaaa', 1798185000000), row('ccccccccccc', 1798184000000)],
    }));
  });
  await boot();
  const hist = () => p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map((x) => x.id); }
    catch (e) { return 'unparsable'; }
  });
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  const fs = require('fs');
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }),
    p.evaluate(() => document.getElementById('libExport').click()),
  ]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  assert.ok(text.indexOf('ccccccccccc') !== -1, 'the backup holds the history rows it was taken with');

  const importIt = async () => {
    const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), p.click('#libImport')]);
    await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    const chip = await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 }).catch(() => null);
    if (chip) await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
    await p.waitForTimeout(2500);
  };

  // 1. with a clear in the way: the history rows stay out, and the import says the clear is why
  await p.evaluate(() => document.getElementById('clearHistBtn').click());
  const clearChip = await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 }).catch(() => null);
  if (clearChip) await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
  await p.waitForTimeout(1500);
  assert.deepEqual(await hist(), [], 'the clear emptied the history');
  await importIt();
  const afterClear = await hist();
  const saidAfterClear = await said();
  const problems = [];
  if (afterClear.length) problems.push('the restore put the cleared history rows back: ' + JSON.stringify(afterClear));
  if (!/clear/i.test(saidAfterClear)) problems.push('the import did not say a clear was why: ' + JSON.stringify(saidAfterClear));
  if (problems.length) {
    console.error('Round 14456: FAIL - a restore after a clear does not keep the history clear:\n  ' + problems.join('\n  '));
    process.exit(1);
  }

  // 2. with no clear: the ordinary merge and its ordinary line
  await p.evaluate(() => {
    const o = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    delete o.cleared7472;
    o.hist = [];
    localStorage.setItem('vp-library.v1', JSON.stringify(o));
  });
  await boot();
  await importIt();
  const afterNoClear = await hist();
  const saidNoClear = await said();
  if (afterNoClear.length !== 2) {
    console.error('Round 14456: FAIL - an import with no clear in the way did not bring the history back:\n  ' + JSON.stringify(afterNoClear) + '\n  ' + JSON.stringify(saidNoClear));
    process.exit(1);
  }
  if (/clear/i.test(saidNoClear)) {
    console.error('Round 14456: FAIL - an import with no clear in the way talks about a clear:\n  ' + JSON.stringify(saidNoClear));
    process.exit(1);
  }
  console.log('PASS a restore after a clear keeps the history clear and says so (' + JSON.stringify(saidAfterClear) + '), and an import with no clear brings the history back (' + JSON.stringify(saidNoClear) + ')');
  process.exit(0);
}).catch((e) => { console.error('Round 14456: FAIL - ' + (e && e.message || e)); process.exit(1); });
