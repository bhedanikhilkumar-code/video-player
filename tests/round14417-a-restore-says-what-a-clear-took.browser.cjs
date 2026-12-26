// Run: node tests/round14417-a-restore-says-what-a-clear-took.browser.cjs
// Round 14417 (w19): a restore after a clear says what the clear took.
//
// A clear is a decision: an older backup must not quietly undo it. But doing nothing and saying nothing is worse than
// either - the person restores a backup that holds two rows and gets an empty queue with no word about why. The rule
// this guard holds: after a clear, importing a backup taken before it does not put the cleared rows back, and the
// import says so in a sentence that names the clear. With no clear in the way, the import behaves exactly as it does
// today - the rows are merged and the ordinary result line is written.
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
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [row('aaaaaaaaaaa'), row('bbbbbbbbbbb')], favs: [], later: [], hist: [row('aaaaaaaaaaa', 1798185000000)] }));
  });
  await boot();
  const queue = () => p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id); }
    catch (e) { return 'unparsable'; }
  });
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  const fs = require('fs');
  // the backup, taken while the queue still holds both rows
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }),
    p.evaluate(() => document.getElementById('libExport').click()),
  ]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  assert.ok(text.indexOf('aaaaaaaaaaa') !== -1, 'the backup holds the rows it was taken with');

  const importIt = async () => {
    const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), p.click('#libImport')]);
    await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    // the import asks before it merges: answer it, or nothing happens and the guard measures an empty room
    const impChip = await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 }).catch(() => null);
    if (impChip) await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
    await p.waitForTimeout(2500);
  };

  // 1. with a clear in the way: the rows stay out, and the import says the clear is why
  await p.evaluate(() => document.getElementById('clearQueueBtn').click());
  await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 });
  await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
  await p.waitForTimeout(1500);
  assert.deepEqual(await queue(), [], 'the clear emptied the queue');
  await importIt();
  const afterClear = await queue();
  const saidAfterClear = await said();
  const problems = [];
  if (afterClear.length) problems.push('the restore put the cleared rows back: ' + JSON.stringify(afterClear));
  if (!/clear/i.test(saidAfterClear)) problems.push('the import did not say a clear was why: ' + JSON.stringify(saidAfterClear));
  if (problems.length) {
    console.error('Round 14417: FAIL - a restore after a clear does not say what the clear took:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  // 2. with no clear: the ordinary merge and its ordinary line
  await p.evaluate(() => {
    const o = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    delete o.cleared7472;
    o.queue = [];
    localStorage.setItem('vp-library.v1', JSON.stringify(o));
  });
  await boot();
  await importIt();
  const saidNoClear = await said();
  if (/clear/i.test(saidNoClear)) {
    console.error('Round 14417: FAIL - an import with no clear in the way talks about a clear:\n  ' + JSON.stringify(saidNoClear));
    process.exit(1);
  }
  console.log('PASS a restore after a clear keeps the clear and says so (' + JSON.stringify(saidAfterClear) + '), and an import with no clear keeps its own line');
  process.exit(0);
}).catch((e) => { console.error(e); process.exitCode = 1; });
