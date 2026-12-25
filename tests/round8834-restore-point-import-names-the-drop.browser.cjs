// Round 8834 (w6): importing pinned points onto a card that already holds six pinned ones drops the older pinned ones -
// and the card used to say "2 restore points imported." with no word about the loss. The kept count matched the file, so
// no sentence fired. Measured on main before the fix: six pinned points, then two more pinned, left Q8, Q7, P6, P5, P4,
// P3 in the store with the message "2 restore points imported." - P1 and P2 gone and unmentioned.
//
// The card keeps six unpinned and six pinned. When the trim takes a point that was already here, the message says how
// many went.
const assert = require('node:assert/strict');
function pt(ts, name, pin, qid) {
  return { ts, kind: 'manual', name, pin: !!pin, d: { queue: [{ id: qid, title: 'Video ' + qid }], favs: [], later: [], playlists: [] } };
}
const pack = (arr) => Buffer.from(JSON.stringify({ vpRestorePoints484: arr }));
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const msg = () => p.evaluate(() => document.getElementById('rpMsg').textContent);
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').map((x) => x.name));
  const importFile = async (name, arr) => { await p.locator('#rpImportFile483').setInputFiles({ name, mimeType: 'application/json', buffer: pack(arr) }); await p.waitForTimeout(600); };

  await p.evaluate(() => { localStorage.removeItem('vp-restorepoints.v1'); });
  await importFile('six.json', [1, 2, 3, 4, 5, 6].map((i) => pt(1000 + i, 'P' + i, true, 'pnt0000000' + i)));
  assert.equal(await msg(), '6 restore points imported.', 'a card with room takes all six and says so');

  await importFile('two.json', [7, 8].map((i) => pt(2000 + i, 'Q' + i, true, 'qnt0000000' + i)));
  const afterMany = await msg();
  assert.match(afterMany, /2 older points were dropped/, 'the import that pushed two pinned points out says so: ' + afterMany);
  assert.match(afterMany, /6 unpinned and 6 pinned/, 'and names both caps, so the person knows which ceiling they hit: ' + afterMany);
  assert.deepEqual((await store()).sort(), ['P3', 'P4', 'P5', 'P6', 'Q7', 'Q8'], 'the two oldest pinned points are the ones that went');

  // the same silence on the single-point import
  await p.evaluate(() => { localStorage.removeItem('vp-restorepoints.v1'); });
  await importFile('six-b.json', [1, 2, 3, 4, 5, 6].map((i) => pt(1000 + i, 'P' + i, true, 'pnt0000000' + i)));
  await importFile('one.json', [pt(3000, 'R1', true, 'rnt0000000' + 1)]);
  const afterOne = await msg();
  assert.match(afterOne, /1 older points were dropped/, 'one pinned point imported onto six pinned ones says which went: ' + afterOne);
  console.log('Round 8834: a restore-point import that pushes pinned points out says how many went');
});
