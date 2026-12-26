// Round 8836 (w6): a pinned copy of a point already on the card was skipped as a duplicate, so the pin never arrived and
// the card said "Nothing new in that file." Measured on main before the fix: import an unpinned point, then import the
// same point pinned, and the card held the point unpinned with that message. The file did carry something new - the pin.
const assert = require('node:assert/strict');
function pt(ts, name, pin, qid) { return { ts, kind: 'manual', name, pin: !!pin, d: { queue: [{ id: qid, title: 'Video ' + qid }], favs: [], later: [], playlists: [] } }; }
const many = (arr) => Buffer.from(JSON.stringify({ vpRestorePoints484: arr }));
const one = (p) => Buffer.from(JSON.stringify({ vpRestorePoint483: p }));
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const msg = () => p.evaluate(() => document.getElementById('rpMsg').textContent);
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]').map((x) => (x.name || 'manual') + (x.pin === true ? '*' : '')));
  const put = async (name, buffer) => { await p.locator('#rpImportFile483').setInputFiles({ name, mimeType: 'application/json', buffer }); await p.waitForTimeout(500); };

  // the many-point file
  await p.evaluate(() => { localStorage.removeItem('vp-restorepoints.v1'); });
  await put('a.json', many([pt(1000, 'A', false, 'pnt0000000' + 1)]));
  assert.deepEqual(await store(), ['A'], 'the first import lands unpinned');
  await put('b.json', many([pt(1000, 'A', true, 'pnt0000000' + 1)]));
  assert.deepEqual(await store(), ['A*'], 'the pinned copy pins the point that was already here');
  assert.match(await msg(), /already here are now pinned/, 'and the message says what the file did: ' + (await msg()));

  // the one-point file
  await p.evaluate(() => { localStorage.removeItem('vp-restorepoints.v1'); });
  await put('c.json', one(pt(2000, 'B', false, 'qnt0000000' + 1)));
  assert.deepEqual(await store(), ['B'], 'the one-point import lands unpinned');
  await put('d.json', one(pt(2000, 'B', true, 'qnt0000000' + 1)));
  assert.deepEqual(await store(), ['B*'], 'its pinned copy pins it too');
  assert.equal(await msg(), 'That restore point is already here. Its pin was added.', 'and says so rather than "already here"');

  // a plain duplicate still says nothing new and changes nothing
  await put('e.json', one(pt(2000, 'B', true, 'qnt0000000' + 1)));
  assert.deepEqual(await store(), ['B*'], 'a plain duplicate changes nothing');
  assert.equal(await msg(), 'That restore point is already here.', 'and still says already here');
  console.log('Round 8836: importing a pinned copy of a point already on the card pins it and says so');
});
