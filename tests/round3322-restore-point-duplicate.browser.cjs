// "Import a point" checked the file against the copy on this device before cleaning it, so a
// point whose lists carried a stray field or one junk item never matched its own cleaned copy
// and came in again as a duplicate every time the same file was imported. The check now runs on
// the cleaned shape, like the multi-point file beside it.
const assert = require('node:assert/strict');
const point = { vpRestorePoint483: { ts: 1733900000000, kind: 'manual', d: {
  queue: [{ id: 'abcdefghijk', title: 'Kept video' }, { id: 'junk', title: 'Not a video id' }],
  favs: [], later: [], playlists: []
} } };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); localStorage.removeItem('vp-restorepoints.v1'); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const importPoint = async () => {
    await p.locator('#rpImportFile483').setInputFiles({ name: 'point.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(point)) });
    await p.waitForTimeout(500);
    return p.evaluate(() => document.getElementById('rpMsg').textContent);
  };
  assert.match(await importPoint(), /Restore point imported/, 'the first import files the point');
  const second = await importPoint();
  assert.match(second, /already here/, 'the same file a second time is refused: ' + second);
  const n = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]') || []).length);
  assert.equal(n, 1, 'one point on the device: ' + n);
  assert.deepEqual(errors, []);
  console.log('PASS the same restore point file does not file twice');
}).catch(e => { console.error(e); process.exitCode = 1; });
