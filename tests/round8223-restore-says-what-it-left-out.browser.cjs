// Round 8223: the restore's merges skip a row whose id is not an 11-character id - the one rule every reader of
// vp-library.v1 shares - but they skipped it in silence. A person restoring a damaged backup was told "Queue +2"
// and never that a third row had been refused, so the backup looked complete when it was not.
// The test imports a backup with two good queue rows and two rows no reader could ever show (a short id and a
// row with no id at all), then requires both halves in the restore line: what came back, and what was left out.
// Nothing else is cleaned - no dedupe, no time normalisation, no invented type - and the second import here
// proves that: a row carrying a string time and an unknown type is still kept, not refused. The queue row shape
// carries id, title, pin and why only, so those extra fields are not expected to survive the merge; what is
// checked is that the row itself is not thrown away for having them.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));

  const restore = async (queue, history) => {
    await p.evaluate(() => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      localStorage.removeItem('vp-lastrestore.v1');
      window.vpConfirm = async () => true;
      // the panel is re-rendered after an import, so the message element is read as it changes, not after
      window.__msgs8223 = [];
      var grab = function () { var m = document.getElementById('libBackupMsg'); var t = m ? m.textContent : ''; if (t && window.__msgs8223.indexOf(t) < 0) window.__msgs8223.push(t); };
      new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    const incoming = Object.assign({}, base, { queue, history: history || [] });
    const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8223-restore-says-what-it-left-out: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForTimeout(2500);
    const line = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
    const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}'));
    await loaded; await p.waitForFunction(() => window.__vpMainOk325);
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
    return { line, queue: stored.queue || [] };
  };

  // 1. two rows it can show, two it cannot
  const first = await restore([
    { id: 'aaaaaaaaaaa', title: 'kept one' },
    { id: 'bbbbbbbbbbb', title: 'kept two' },
    { id: 'short', title: 'bad id' },
    { title: 'no id at all' }
  ], [{ id: 'ddddddddddd', title: 'one history row' }, { id: 'zz', title: 'bad history id' }]);
  assert.equal(first.queue.length, 2, 'the two rows with usable ids are restored: ' + JSON.stringify(first.queue.map(r => r.id)));
  assert.ok(first.line.length > 0, 'the restore keeps a ledger line: ' + JSON.stringify(first.line));
  assert.match(first.line, /Left out saved rows it could not read: 3\./, 'the line names the refused rows: ' + JSON.stringify(first.line));


  // 2. a row with a string time and an unknown type is restored untouched - this round cleans ids only
  const second = await restore([{ id: 'ccccccccccc', title: 'string time', t: '120', type: 'live' }]);
  const kept = second.queue.filter(r => r.id === 'ccccccccccc');
  assert.equal(kept.length, 1, 'the row is restored: ' + JSON.stringify(second.queue));
  assert.equal(kept[0].title, 'string time', 'and its title comes with it: ' + JSON.stringify(kept[0]));
  assert.doesNotMatch(second.line, /Left out saved rows/, 'nothing was left out in that file: ' + JSON.stringify(second.line));
  assert.deepEqual(errors, []);
  console.log('PASS the restore says how many saved rows it could not read, and cleans nothing else');
}).catch(e => { console.error(e); process.exitCode = 1; });
