// Round 8220: the restore wrote vp-chapters.v1 raw, while every reader cleans it with chClean3301. A backup
// row the cleaner refuses therefore sat in the store, was dropped on read, and was still counted: the list
// showed no chapters for that file and the restore line said "Chapters restored: 1." The import now cleans
// with the same function the readers use, so the store holds only what can be shown, and the count follows
// the store. The same cleaner now also reads a stated time given as a digits-only string, like the download
// store (8214) and the timed notes (8217), instead of throwing the row away over its JSON type.
// Two imports: one file with a good row, a string-time row and two unusable rows, and one file whose only
// row is unusable. The first must keep two rows and be counted; the second must store nothing and say nothing.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));

  const restore = async (chapters) => {
    await p.evaluate(() => { localStorage.setItem('vp-chapters.v1', '{}'); localStorage.removeItem('vp-lastrestore.v1'); });
    // raw stores ride the backup under settings, not at the top level
    const incoming = Object.assign({}, base, { settings: Object.assign({}, base.settings, { 'vp-chapters.v1': chapters }) });
    await p.evaluate(() => { window.vpConfirm = null; });
    const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8220-chapters-clean-on-import: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.locator('#libImportFile').setInputFiles({ name: 'ch.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForTimeout(2500);
    const line = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
    await loaded; await p.waitForFunction(() => window.__vpMainOk325);
    const stored = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-chapters.v1') || '{}'); } catch (e) { return {}; } });
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
    return { line, stored };
  };

  // 1. a usable row, a string-time row, and two rows the app cannot show
  const K = 'A.mp4|100|200';
  const first = await restore({ [K]: [{ t: 90, name: 'Intro' }, { t: '120', name: 'Chorus' }, { t: 'yesterday', name: 'bad' }, null] });
  const rows = first.stored[K] || [];
  assert.equal(rows.length, 2, 'only the two usable chapter rows are stored: ' + JSON.stringify(first.stored));
  assert.deepEqual(rows.map(r => r.t), [90, 120], 'the stated string time is read as a number: ' + JSON.stringify(rows.map(r => r.t)));
  assert.match(first.line, /Chapters restored: 1/, 'the file that survived cleaning is counted: ' + JSON.stringify(first.line));

  // 2. a file whose only row cannot be shown: nothing stored, nothing claimed
  const K2 = 'B.mp4|100|200';
  const second = await restore({ [K2]: [{ t: 'yesterday', name: 'bad' }] });
  assert.equal(second.stored[K2], undefined, 'a file with no usable row is not stored at all: ' + JSON.stringify(second.stored));
  assert.doesNotMatch(second.line, /Chapters restored/, 'and the restore does not claim it: ' + JSON.stringify(second.line));
  assert.deepEqual(errors, []);
  console.log('PASS chapters are cleaned on import with the readers rule, and the count follows what was stored');
}).catch(e => { console.error(e); process.exitCode = 1; });
