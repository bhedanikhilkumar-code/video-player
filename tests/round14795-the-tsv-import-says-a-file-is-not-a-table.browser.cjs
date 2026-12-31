// The card that imports cards from a TSV answered a plain text file, and a backup dropped there by mistake, with "Ready
// to add 0; skipped 1 invalid, duplicate or over-limit row." - it blamed a row and the file has no rows at all, because
// it is not a table. The card now says the file is not a TSV table, in the app's own words, and a file with tabs keeps
// the old answers: a real table reads, an empty file says "Ready to add 0.", and Add stays disabled unless rows are ready.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const feed = (name, text) => p.evaluate(async ([nm, tx]) => {
    const inp = document.getElementById('dxFile261');
    const st = document.getElementById('dxStatus261');
    const add = document.getElementById('dxAdd261');
    if (!inp || !st) return { err: 'the TSV card is not on the page' };
    const dt = new DataTransfer();
    dt.items.add(new File([tx], nm, { type: 'text/plain' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 1200));
    return {
      status: String(st.textContent || '').replace(/\s+/g, ' ').trim(),
      addDisabled: add ? !!add.disabled : null,
    };
  }, [name, text]);

  // 1. A plain text file is not a table: it says so, and it does not count a row that was never there.
  const plain = await feed('notes.txt', 'hello world, this is not a table at all');
  assert.ok(!plain.err, plain.err || '');
  assert.ok(/not a TSV table/i.test(plain.status), 'a plain text file is named as not a table, got ' + JSON.stringify(plain.status));
  assert.ok(!/skipped/i.test(plain.status), 'no row is blamed for a file that has none, got ' + JSON.stringify(plain.status));
  assert.equal(plain.addDisabled, true, 'Add stays disabled for a file that is not a table');

  // 2. A backup dropped on the wrong card gets the same answer.
  const backup = await feed('video-player-backup.json', '{"app":"hd-video-player","exportedAt":1766875200000,"queue":[]}');
  assert.ok(/not a TSV table/i.test(backup.status), 'a backup file is named as not a table, got ' + JSON.stringify(backup.status));
  assert.equal(backup.addDisabled, true, 'Add stays disabled for a backup file');

  // 3. An empty file keeps its old answer - nothing to import, and no row blamed either.
  const empty = await feed('empty.tsv', '');
  assert.ok(/Ready to add 0/i.test(empty.status), 'an empty file still says Ready to add 0, got ' + JSON.stringify(empty.status));
  assert.ok(!/skipped/i.test(empty.status), 'an empty file blames no row, got ' + JSON.stringify(empty.status));

  // 4. A real table still reads.
  const real = await feed('data.tsv', 'title\turl\nOne\thttps://youtu.be/aaaaaaaaaaa\n');
  assert.ok(/Ready to add 2/i.test(real.status), 'a real .tsv reads as before, got ' + JSON.stringify(real.status));
  assert.equal(real.addDisabled, false, 'Add is enabled for a real table');

  console.log('PASS the TSV import names a file that is not a table, blames no row, and leaves a real table and an empty file alone');
});
