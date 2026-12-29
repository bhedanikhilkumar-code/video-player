// Round 8810, second direction on its own so it has its own exit status: a reorder with no file open has no position
// to describe. It must not invent one, and it must not take the line away from the message that owns it - the
// removal sentence keeps it. This direction already held before the round 8810 fix (measured on the unpatched tree),
// so it is the guard against the fix overreaching: the rebuild in updateLocalButtons must stay quiet when localIndex
// is -1, and the sort chips must not write the line themselves.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const line = () => p.evaluate(() => document.getElementById('lpSessionMsg').textContent || '');
  const listState = () => p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#lpQueue button[data-file-index]'));
    const active = rows.find((b) => b.getAttribute('aria-current') === 'true');
    return {
      order: rows.map((b) => b.querySelector('.file-name').textContent),
      activeNumber: active ? active.querySelector('.file-number').textContent : '',
    };
  });

  await pick([files[0], files[1], files[2], files[3]]);
  await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('button[data-file-index="0"]').click());
  await p.waitForTimeout(900);
  assert.match(await line(), /^File 1 of 4: Opening\.mp4/, 'a file is open and the line says which one');

  // Remove the playing row: the player lets go, and the removal sentence owns the line.
  await p.evaluate(() => document.querySelector('button[data-file-remove="0"]').click());
  await p.waitForTimeout(500);
  const removal = await line();
  assert.match(removal, /Removed Opening\.mp4/, `the removal owns the line: "${removal}"`);
  const noFile = await p.evaluate(() => !!document.getElementById('lpVideo').getAttribute('src'));
  assert.equal(noFile, false, 'and no file is open');

  // Pick order of what is left is Middle, Finale, Encore; A to Z makes it Encore, Finale, Middle.
  await p.evaluate(() => document.getElementById('lpSortBtn').click());
  await p.waitForTimeout(500);
  const sorted = await listState();
  assert.deepEqual(sorted.order, ['Encore.mp4', 'Finale.mp4', 'Middle.mp4'], 'the remaining files sorted');
  assert.equal(sorted.activeNumber, '', 'no row claims to be the one playing');
  const after = await line();
  assert.doesNotMatch(after, /^File \d+ of \d+:/, `no position line is invented for a file that is not open: "${after}"`);
  assert.equal(after, removal, 'and the reorder did not take the line from the message that owned it');

  assert.deepEqual(errors, []);
  console.log('PASS round 8810b: a sort with nothing open reorders the list and invents no position line, leaving the removal sentence in place');
});
