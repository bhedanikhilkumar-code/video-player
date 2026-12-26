// Round 8904 (w6): a restore-point file whose point held no videos answered "Nothing new in that file." - the point was
// skipped by the empty check, so the card named the wrong reason. Measured on main: an empty point in a many-point file and
// an empty single point both produced that sentence (the single one produced "This file is not a restore point."). A true
// duplicate still says "Nothing new in that file.", which is what that sentence is for.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const put = async (name, obj) => {
    await p.locator('#rpImportFile483').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) });
    await p.waitForTimeout(500);
    return p.evaluate(() => document.getElementById('rpMsg').textContent);
  };
  await p.evaluate(() => { localStorage.removeItem('vp-restorepoints.v1'); });
  const emptyD = { queue: [], favs: [], later: [], playlists: [] };

  const many = await put('empty.json', { vpRestorePoints484: [{ ts: 1, d: emptyD }] });
  assert.equal(many, 'That file has a restore point with no videos in it, so there is nothing to restore.', 'an empty point in a file says why it was skipped: ' + many);

  const one = await put('empty1.json', { vpRestorePoint483: { ts: 2, d: emptyD } });
  assert.equal(one, 'That restore point has no videos in it, so there is nothing to restore.', 'an empty single point is still a restore point: ' + one);

  const good = { vpRestorePoints484: [{ ts: 3, d: { queue: [{ id: 'pnt00000001', title: 'A' }], favs: [], later: [], playlists: [] } }] };
  const first = await put('good.json', good);
  assert.equal(first, '1 restore points imported.', 'a point with a video imports: ' + first);
  const dup = await put('good2.json', good);
  assert.equal(dup, 'Nothing new in that file.', 'and a true duplicate still says nothing new: ' + dup);
  console.log('Round 8904: an empty point names its own reason, and a duplicate still says nothing new');
});
