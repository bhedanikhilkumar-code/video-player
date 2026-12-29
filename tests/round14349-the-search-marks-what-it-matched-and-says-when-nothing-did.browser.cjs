// Round 14349 (w5, tooling): pins what the library search does today, measured on the tip rather than assumed.
// Round 5558 marks the run a word matched inside the row's own text, and the empty state names a miss. Both were
// read here through the app's own import path (#libImportFile, which is how a device gets titled rows) and its own
// search box, so the guard fails if either stops happening: a mark left behind by a previous word, a mark that
// covers more than the matched run, or a miss that shows nothing and says nothing.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, errors }) => {
  const ROWS = [{ id: 'fav00000001', title: 'Zebra Crossing' }, { id: 'fav00000002', title: 'Mango Sorbet' }, { id: 'fav00000003', title: 'Apple Tart' }];
  await boot();
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ queue: [], favourites: ROWS }), 'utf8') });
  await p.waitForTimeout(2000);
  const read = () => p.evaluate(() => ({
    marks: Array.from(document.querySelectorAll('.lshl5558')).map((s) => s.textContent),
    rows: Array.from(document.querySelectorAll('#favList > li')).filter((li) => li.offsetHeight > 0 && !li.hidden).length,
    allRows: document.querySelectorAll('#favList > li').length,
    msg: ((document.getElementById('libSearchMsg') || {}).textContent || '').trim(),
  }));
  const search = async (q) => { await p.fill('#libSearch', q); await p.waitForTimeout(900); return read(); };
  const seeded = await read();
  assert.equal(seeded.rows, 3, 'the import put the three rows in the favourites list (' + JSON.stringify(seeded) + ')');
  assert.deepEqual(seeded.marks, [], 'nothing is marked before a word is typed (' + JSON.stringify(seeded.marks) + ')');
  const zeb = await search('zeb');
  assert.equal(zeb.rows, 1, 'one row is shown for "zeb" (' + JSON.stringify(zeb) + ')');
  assert.ok(/showing 1 of 3/i.test(zeb.msg), 'and the search line counts it against the whole list (' + JSON.stringify(zeb.msg) + ')');
  assert.deepEqual(zeb.marks, ['Zeb'], 'the mark covers exactly the run the word matched, in the row\'s own casing (' + JSON.stringify(zeb.marks) + ')');
  const man = await search('man');
  assert.deepEqual(man.marks, ['Man'], 'a new word moves the mark with it, and the old one is gone (' + JSON.stringify(man.marks) + ')');
  const miss = await search('zzz');
  assert.equal(miss.rows, 0, 'no row matches "zzz" (' + JSON.stringify(miss) + ')');
  assert.deepEqual(miss.marks, [], 'a miss leaves no mark behind (' + JSON.stringify(miss.marks) + ')');
  assert.ok(/nothing matches/i.test(miss.msg), 'a miss says so in the search line (' + JSON.stringify(miss.msg) + ')');
  const cleared = await search('');
  assert.equal(cleared.rows, 3, 'clearing the box brings every row back (' + JSON.stringify(cleared) + ')');
  assert.deepEqual(cleared.marks, [], 'and leaves no mark behind (' + JSON.stringify(cleared.marks) + ')');
  assert.equal(cleared.msg, '', 'and the search line goes quiet (' + JSON.stringify(cleared.msg) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the search marks the run it matched ("Zeb" then "Man"), a miss says "Nothing matches", and clearing the box clears both');
});
