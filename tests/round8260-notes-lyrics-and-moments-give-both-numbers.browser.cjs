// Round 8260: notes, lyrics and moments all merge on import - measured on unpatched main, not read off the writer - and
// all three lines gave a bare count beside a store that can hold more than the backup brought, which reads as a total.
// The same reading problem 8258 and 8259 fixed for chapters and memories. One helper, three call sites: when the device
// holds more than the backup brought, each line gives both numbers; on an empty device it keeps the plain count.
const assert = require('node:assert/strict');
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const restore = async (local, file) => {
    await p.evaluate((arg) => {
      ['vp-notes.v1', 'vp-lyrics.v1', 'vp-marks.v1'].forEach((k) => localStorage.removeItem(k));
      Object.keys(arg.local).forEach((k) => localStorage.setItem(k, JSON.stringify(arg.local[k])));
      localStorage.removeItem('vp-lastrestore.v1');
    }, { local });
    await boot();
    await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
    const settings = {};
    const incoming = Object.assign({ app: 'hd-video-player', version: 2, queue: [{ id: C, title: 'q' }] }, file || {});
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForTimeout(2500);
    return p.evaluate(() => ({
      notes: localStorage.getItem('vp-notes.v1'), lyrics: localStorage.getItem('vp-lyrics.v1'), marks: localStorage.getItem('vp-marks.v1'),
      ledger: (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''
    }));
  };
  const LOCAL = { 'vp-notes.v1': { [A]: 'my note' }, 'vp-lyrics.v1': { [A]: 'my lyrics' }, 'vp-marks.v1': { [A]: [{ t: 5, name: 'mine' }] } };
  const FILE = { notes: { [B]: 'their note' }, lyrics: { [B]: 'their lyrics' }, moments: { [B]: [{ t: 9, name: 'theirs' }] } };

  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();

  // 1. the device holds one video's worth of each, the backup brings another's
  const both = await restore(LOCAL, FILE);
  assert.ok(JSON.parse(both.notes)[A] && JSON.parse(both.notes)[B], 'both notes survive: ' + both.notes);
  assert.ok(JSON.parse(both.lyrics)[A] && JSON.parse(both.lyrics)[B], 'both lyrics survive: ' + both.lyrics);
  assert.ok(JSON.parse(both.marks)[A] && JSON.parse(both.marks)[B], 'both moment lists survive: ' + both.marks);
  assert.match(both.ledger, /Notes: 2 videos on this device, 1 of them from the backup\./, 'notes give both numbers: ' + JSON.stringify(both.ledger));
  assert.match(both.ledger, /Lyrics: 2 videos on this device, 1 of them from the backup\./, 'lyrics give both numbers: ' + JSON.stringify(both.ledger));
  assert.match(both.ledger, /Moments: 2 videos on this device, 1 of them from the backup\./, 'moments give both numbers: ' + JSON.stringify(both.ledger));

  // 2. an empty device keeps the plain counts
  await boot();
  const fresh = await restore({}, FILE);
  assert.match(fresh.ledger, /Notes restored: 1\./, 'plain count for notes: ' + JSON.stringify(fresh.ledger));
  assert.match(fresh.ledger, /Lyrics restored: 1\./, 'plain count for lyrics: ' + JSON.stringify(fresh.ledger));
  assert.match(fresh.ledger, /Moments restored: 1\./, 'plain count for moments: ' + JSON.stringify(fresh.ledger));
  assert.doesNotMatch(fresh.ledger, /from the backup/, 'with no second number to give: ' + JSON.stringify(fresh.ledger));

  // 3. a backup with none of them leaves this device's alone
  await boot();
  const untouched = await restore(LOCAL, {});
  assert.deepEqual(JSON.parse(untouched.notes)[A], 'my note', 'notes untouched: ' + untouched.notes);
  assert.deepEqual(JSON.parse(untouched.marks)[A], [{ t: 5, name: 'mine' }], 'moments untouched: ' + untouched.marks);
  assert.doesNotMatch(untouched.ledger, /Notes|Lyrics|Moments/, 'and nothing is claimed: ' + JSON.stringify(untouched.ledger));
  assert.deepEqual(errors, []);
  console.log('PASS notes, lyrics and moments give both numbers when the device holds more than the backup brought');
}).catch(e => { console.error(e); process.exitCode = 1; });
