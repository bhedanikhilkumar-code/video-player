// Round 8224: the confirm dialog is the only chance a person gets to see what a backup file would do. It counted
// what the file would add and said nothing about rows no reader can show, so a damaged backup was confirmed as a
// clean import and the person learned what was refused only after it had run. The test cancels the import (the
// confirm returns false) and reads the sentence it was asked to approve.
// Covers the queue and the history list, and both bad shapes: an id that is not 11 characters, and a row with no
// id at all. Favourites and Watch later go through the same one-line count expression, so they are counted by the
// identical code path rather than by a second case here.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));

  const ask = async (extra) => {
    await p.evaluate(() => { window.__pre8224 = null; window.vpConfirm = function (msg) { window.__pre8224 = msg; return Promise.resolve(false); }; });
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(Object.assign({}, base, extra))) });
    await p.waitForFunction(() => window.__pre8224, null, { timeout: 8000 });
    const msg = await p.evaluate(() => window.__pre8224);
    await p.waitForTimeout(600);
    return msg;
  };

  // 1. a damaged backup: the question says what would be added and what would be left out
  const damaged = await ask({
    queue: [{ id: 'aaaaaaaaaaa', title: 'kept' }, { id: 'short', title: 'bad id' }, { title: 'no id' }],
    history: [{ id: 'ddddddddddd', title: 'one history row' }, { id: 'zz', title: 'bad history id' }]
  });
  assert.match(damaged, /would add: Queue \+1/, 'the question names what would be added: ' + JSON.stringify(damaged));
  assert.match(damaged, /Left out saved rows it could not read: 3\./, 'and what it would leave out: ' + JSON.stringify(damaged));
  assert.match(damaged, /Nothing changes until you confirm\./, 'and still says nothing has happened yet: ' + JSON.stringify(damaged));

  // 2. a clean backup: no such clause, and the question still reads as it did
  const clean = await ask({ queue: [{ id: 'bbbbbbbbbbb', title: 'kept too' }] });
  assert.match(clean, /would add: Queue \+1/, 'the clean question names what would be added: ' + JSON.stringify(clean));
  assert.doesNotMatch(clean, /Left out saved rows/, 'and says nothing about rows it would leave out: ' + JSON.stringify(clean));

  // 3. nothing was written by either cancelled import
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}'));
  assert.deepEqual(stored.queue || [], [], 'a cancelled import changes nothing: ' + JSON.stringify(stored.queue));
  assert.deepEqual(errors, []);
  console.log('PASS the confirm question names the saved rows it would leave out, before the import runs');
}).catch(e => { console.error(e); process.exitCode = 1; });
