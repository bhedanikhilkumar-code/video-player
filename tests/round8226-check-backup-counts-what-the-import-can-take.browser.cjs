// Round 8226: Check backup is what a person reads before deciding to import, and it counted raw array lengths. A
// file whose queue held five rows, three of them unreadable, was checked as "Queue 5" and closed with "Looks good"
// while the import would only ever take two. This test checks a damaged file through the Check backup chip and
// requires the summary to count the two readable rows, name the three it cannot read, and - when nothing in the
// file is readable - say there is nothing to restore instead of reassuring.
// Covers the queue and the history list; favourites and Watch later use the same counter, so they are one code
// path rather than a second case.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));

  const check = async (file) => {
    await p.evaluate(() => { window.vpConfirm = async () => false; });
    await p.locator('#libCheckFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await p.waitForFunction(() => { var m = document.getElementById('libBackupMsg'); return m && /Backup from|Nothing in this file|not a backup|could not be read/.test(m.textContent); }, null, { timeout: 8000 });
    return p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  };

  // 1. five queue rows, three unreadable; two history rows, one unreadable
  const damaged = await check(Object.assign({}, base, {
    queue: [{ id: 'aaaaaaaaaaa', title: 'kept one' }, { id: 'bbbbbbbbbbb', title: 'kept two' },
            { id: 'short', title: 'bad id' }, { title: 'no id' }, { id: 'x', title: 'too short' }],
    history: [{ id: 'ddddddddddd', title: 'one history row' }, { id: 'zz', title: 'bad history id' }]
  }));
  assert.match(damaged, /Queue 2/, 'the check counts the rows the import can take, not the raw length: ' + JSON.stringify(damaged));
  assert.match(damaged, /History 1/, 'and the same for history: ' + JSON.stringify(damaged));
  assert.match(damaged, /Left out saved rows it could not read: 4/, 'and names the four it cannot read: ' + JSON.stringify(damaged));

  // 2. a file where nothing is readable: no "looks good" about a file that carries nothing usable
  // a minimal file: no settings and no other store, so the only content it carries is unreadable rows
  const empty = await check({ app: 'hd-video-player', queue: [{ id: 'short', title: 'bad' }, { title: 'no id' }], history: [{ id: 'zz', title: 'bad' }] });
  assert.match(empty, /Queue 0/, 'nothing readable in the queue: ' + JSON.stringify(empty));
  assert.match(empty, /Nothing in this file to restore\./, 'and the file says so instead of reassuring: ' + JSON.stringify(empty));
  assert.deepEqual(errors, []);
  console.log('PASS Check backup counts the rows the import can take and names the ones it cannot read');
}).catch(e => { console.error(e); process.exitCode = 1; });
