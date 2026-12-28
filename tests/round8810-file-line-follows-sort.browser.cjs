// Round 8810: the picked-file list and the line under the player both say which file you are on - the list with its
// row numbers and the highlight, the line with "File 2 of 4: name". Remove a row above the playing one and the line
// was rebuilt (round 5844), but the three sort chips move the playing row the same way and never rebuilt it, so after
// Sort A to Z the highlight sat on row 04 while the line still said File 1. Two surfaces, one fact, disagreeing.
// Both directions: a sort with a file open must renumber the line and leave the file playing, and a sort with
// nothing open must not invent a position for a file that is not there.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const line = () => p.evaluate(() => document.getElementById('lpSessionMsg').textContent || '');
  const listState = () => p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#lpQueue button[data-file-index]'));
    const active = rows.find((b) => b.getAttribute('aria-current') === 'true');
    return {
      order: rows.map((b) => b.querySelector('.file-name').textContent),
      activeNumber: active ? active.querySelector('.file-number').textContent : '',
      activeName: active ? active.querySelector('.file-name').textContent : '',
    };
  });

  await pick([files[0], files[1], files[2], files[3]]);
  await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('button[data-file-index="0"]').click());
  await p.waitForTimeout(900);

  const before = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return { name: v.dataset.fileName276 || '', src: v.getAttribute('src') || '', paused: v.paused };
  });
  assert.equal(before.name, 'Opening.mp4', 'the first picked file is the one playing');
  const first = await line();
  assert.match(first, /^File 1 of 4: Opening\.mp4/, `and the line says it is the first of four: "${first}"`);

  // Pick order is Opening, Middle, Finale, Encore; A to Z puts Opening last.
  await p.evaluate(() => document.getElementById('lpSortBtn').click());
  await p.waitForTimeout(500);

  const sorted = await listState();
  assert.deepEqual(sorted.order, ['Encore.mp4', 'Finale.mp4', 'Middle.mp4', 'Opening.mp4'], 'the list is in A to Z order');
  assert.equal(sorted.activeName, 'Opening.mp4', 'the playing file is still the highlighted row');
  assert.equal(sorted.activeNumber, '04', 'and it is row four now');

  // RED: the line still said "File 1 of 4" while the highlight sat on row 04.
  const afterSort = await line();
  assert.match(afterSort, /^File 4 of 4: Opening\.mp4/, `the line follows the row it describes: "${afterSort}"`);

  const after = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return { name: v.dataset.fileName276 || '', src: v.getAttribute('src') || '', paused: v.paused };
  });
  assert.equal(after.src, before.src, 'sorting did not reload the file');
  assert.equal(after.name, 'Opening.mp4', 'the same file is still the one open');
  assert.equal(after.paused, false, 'and it is still playing - a reorder is not a stop');

  // The other direction: with nothing open, a reorder has no position to describe. Remove the playing row, which
  // leaves Middle, Finale, Encore in pick order, then sort - the removal line stays, no "File 0 of 3" appears.
  await p.evaluate(() => document.querySelector('button[data-file-remove="3"]').click());
  await p.waitForTimeout(500);
  const afterRemove = await line();
  assert.match(afterRemove, /Removed Opening\.mp4/, `the removal is what the line says: "${afterRemove}"`);

  await p.evaluate(() => document.getElementById('lpSortBtn').click());
  await p.waitForTimeout(500);
  const sortedNoFile = await listState();
  assert.deepEqual(sortedNoFile.order, ['Encore.mp4', 'Finale.mp4', 'Middle.mp4'], 'the remaining files sorted');
  assert.equal(sortedNoFile.activeNumber, '', 'and no row claims to be the one playing');
  const lineNoFile = await line();
  assert.doesNotMatch(lineNoFile, /^File \d+ of \d+:/, `no position line is invented for a file that is not open: "${lineNoFile}"`);

  assert.deepEqual(errors, []);
  console.log('PASS round 8810: sorting the picked files renumbers the "File N of M" line to the row that is playing, and invents nothing when no file is open');
});
