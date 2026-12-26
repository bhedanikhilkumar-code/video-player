// Round 8257: Check backup closes with "Import backup above merges it into this device", but the tags store was written
// whole from the file, so tags kept on this device for videos the file never mentions were destroyed by a restore and
// the line said nothing about it. The test keeps tags for one video, imports a file that tags a different video, and
// requires both to be there afterwards; then imports a file with no tags at all and requires the local ones untouched.
const assert = require('node:assert/strict');
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const restore = async (tags) => {
    await p.evaluate((t) => {
      localStorage.setItem('vp-tags.v1', JSON.stringify(t.local));
      localStorage.removeItem('vp-lastrestore.v1');
      window.vpConfirm = function () { return Promise.resolve(true); };
    }, tags);
    const settings = tags.file ? { 'vp-tags.v1': tags.file } : {};
    const incoming = { app: 'hd-video-player', version: 2, queue: [{ id: C, title: 'q' }], settings };
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForTimeout(2500);
    return p.evaluate(() => ({
      stored: (() => { try { return JSON.parse(localStorage.getItem('vp-tags.v1') || 'null'); } catch (e) { return null; } })(),
      ledger: (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''
    }));
  };

  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();

  // 1. the file tags a different video: both sets of tags are here afterwards
  const merged = await restore({ local: { [A]: ['mine'] }, file: { [B]: ['theirs'] } });
  assert.deepEqual(merged.stored[A], ['mine'], 'the tags this device already kept survive the restore: ' + JSON.stringify(merged.stored));
  assert.deepEqual(merged.stored[B], ['theirs'], 'and the file\'s tags arrive: ' + JSON.stringify(merged.stored));
  assert.match(merged.ledger, /Video tags restored: 1/, 'the line counts the one video the file added: ' + JSON.stringify(merged.ledger));

  // 2. the file tags the same video: the file wins, and nothing else is lost
  const clash = await restore({ local: { [A]: ['mine'], [B]: ['theirs'] }, file: { [A]: ['fromfile'] } });
  assert.deepEqual(clash.stored[A], ['fromfile'], 'the file wins on a video both know: ' + JSON.stringify(clash.stored));
  assert.deepEqual(clash.stored[B], ['theirs'], 'and the other video keeps its tags: ' + JSON.stringify(clash.stored));

  // 3. a file with no tags at all leaves the local ones alone
  const untouched = await restore({ local: { [A]: ['mine'] }, file: null });
  assert.deepEqual(untouched.stored[A], ['mine'], 'a file with no tags does not touch this device\'s tags: ' + JSON.stringify(untouched.stored));
  assert.deepEqual(errors, []);
  console.log('PASS a restore merges tags into this device instead of replacing them');
}).catch(e => { console.error(e); process.exitCode = 1; });
