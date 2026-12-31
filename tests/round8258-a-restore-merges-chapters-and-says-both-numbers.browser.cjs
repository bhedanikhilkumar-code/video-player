// Round 8258: chapters followed the path tags did. Check backup promises the import "merges it into this device", and
// the chapters store was written whole from the file, so the lists a person made here for videos the file never
// mentions were destroyed by a restore. The store is merged now, and because it is merged the line says both numbers
// instead of a bare count that reads as a total.
// Three cases: a device holding one file's chapters imports a file with another's (both kept, both numbers said); an
// empty device imports the same file (plain count, nothing to distinguish); a file with no chapters leaves the
// device's lists exactly as they were.
const assert = require('node:assert/strict');
const A = 'a.mp4|100|200', B = 'b.mp4|300|400', C = 'ccccccccccc';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const restore = async (local, file) => {
    await p.evaluate((arg) => {
      if (arg.local) localStorage.setItem('vp-chapters.v1', JSON.stringify(arg.local)); else localStorage.removeItem('vp-chapters.v1');
      localStorage.removeItem('vp-lastrestore.v1');
      window.vpConfirm = function () { return Promise.resolve(true); };
    }, { local });
    const settings = file ? { 'vp-chapters.v1': file } : {};
    const incoming = { app: 'hd-video-player', version: 2, queue: [{ id: C, title: 'q' }], settings };
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForTimeout(2500);
    return p.evaluate(() => ({
      stored: (() => { try { return JSON.parse(localStorage.getItem('vp-chapters.v1') || 'null'); } catch (e) { return null; } })(),
      line: document.getElementById('libBackupMsg').textContent,
      ledger: (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''
    }));
  };

  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();

  // 1. the device already holds one file's chapters, the file brings another's
  const both = await restore({ [A]: [{ t: 5, name: 'mine' }] }, { [B]: [{ t: 9, name: 'theirs' }] });
  assert.ok(both.stored[A], 'the chapters this device already kept survive: ' + JSON.stringify(both.stored));
  assert.ok(both.stored[B], 'and the file\'s chapters arrive: ' + JSON.stringify(both.stored));
  assert.match(both.ledger, /Chapters: 2 files on this device, 1 of them from the backup\./, 'the line says both numbers, not a bare count: ' + JSON.stringify(both.ledger));

  // 2. an empty device gets the plain count, because there is nothing to distinguish
  await boot();
  const fresh = await restore(null, { [B]: [{ t: 9, name: 'theirs' }] });
  assert.ok(fresh.stored[B], 'the file\'s chapters arrive on an empty device: ' + JSON.stringify(fresh.stored));
  assert.match(fresh.ledger, /Chapters restored: 1\./, 'and the line is the plain count: ' + JSON.stringify(fresh.ledger));
  assert.doesNotMatch(fresh.ledger, /from the backup/,  'with no second number to give: ' + JSON.stringify(fresh.ledger));

  // 3. a file with no chapters leaves the device's lists alone
  await boot();
  const untouched = await restore({ [A]: [{ t: 5, name: 'mine' }] }, null);
  assert.deepEqual(untouched.stored[A], [{ t: 5, name: 'mine' }], 'a file with no chapters does not touch this device\'s: ' + JSON.stringify(untouched.stored));
  assert.doesNotMatch(untouched.ledger, /Chapters/, 'and claims nothing: ' + JSON.stringify(untouched.ledger));
  assert.deepEqual(errors, []);
  console.log('PASS a restore merges chapters and the line gives both numbers when they differ');
}).catch(e => { console.error(e); process.exitCode = 1; });
