/* Pin (w19): a list file imports the rows it can use, counts the rest, and refuses a file it cannot read.

   Three cases measured on this build before the guard existed, all three unpinned:
   A. a .m3u of 19 lines holding four real links plus rows that are not videos and numbered title lines - the app makes a
      playlist named after the file with exactly those four videos and says "Imported playlist "bad-import" with 4
      videos. 9 rows were not videos or were repeats - skipped."
   B. the same kind of file with no #EXTM3U header at all - the header is not required, the two real links land, and the
      line counts the two rows it skipped.
   C. a .csv, which this importer does not read - "That file could not be read. Use an .m3u playlist or a playlist file
      made by this app.", and the stored playlists are left exactly as they were.

   What this pins is the honest middle: neither the whole file refused nor a silent half-import, and a file it cannot read
   refused out loud instead of adding something partial. A change that drops the count, miscounts it, starts swallowing
   the bad rows, or half-imports a format it does not support has to fail here.

   What this cannot see: a repeat inside the same file (the count folds "not videos" and "repeats" into one number by
   design), and a file with no valid rows at all. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const write = (name, lines) => { const f = path.join(os.tmpdir(), name); fs.writeFileSync(f, lines.join('\n')); return f; };
  const mixed = write('bad-import.m3u', [
    '1. First real video', 'https://youtu.be/dQw4w9WgXcQ',
    '2. Second real', 'https://youtu.be/9bZkp7q19f0',
    'garbage line one', 'not a url at all',
    '3. Third real', 'https://youtu.be/kJQP7kiw5Fk',
    'garbage two', '???',
    '4. Fourth real', 'https://youtu.be/ZbZSe6N_BXs',
    'trailing junk', ''
  ]);
  const noHeader = write('no-header.m3u', [
    'https://youtu.be/dQw4w9WgXcQ', 'junk row', 'https://youtu.be/9bZkp7q19f0', '??', ''
  ]);
  const wrongFormat = write('wrong.csv', ['title,url', 'First,https://youtu.be/kJQP7kiw5Fk', 'broken,', '']);

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 45000 });
  await p.evaluate(() => { document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(400);

  const read = () => p.evaluate(() => {
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return {
      names: pls.map((x) => x.name),
      items: pls.length ? (pls[0].items || []).map((i) => i.id) : [],
      all: pls.map((x) => (x.items || []).length),
      line: ((document.getElementById('plMsg') || {}).textContent || '').trim(),
      err: ((document.getElementById('libError') || {}).textContent || '').trim()
    };
  });

  // A. rows it can use land, the rest are counted.
  await p.locator('#plImportFile').setInputFiles(mixed);
  await p.waitForTimeout(1500);
  let got = await read();
  assert.deepEqual(got.names, ['bad-import'], 'A: the file must land as one playlist named after it, the store held ' + JSON.stringify(got.names));
  assert.deepEqual(got.items, ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk', 'ZbZSe6N_BXs'],
    'A: only the four real links belong in the playlist, it held ' + JSON.stringify(got.items));
  assert.equal(got.line, 'Imported playlist "bad-import" with 4 videos. 9 rows were not videos or were repeats - skipped.',
    'A: the app must import what it can and count what it skipped, it said "' + got.line + '"');
  assert.equal(got.err, '', 'A: the card must not also raise an error, it said "' + got.err + '"');

  // B. no #EXTM3U header: still imports, still counts.
  await p.locator('#plImportFile').setInputFiles(noHeader);
  await p.waitForTimeout(1500);
  got = await read();
  assert.deepEqual(got.names, ['bad-import', 'no-header'], 'B: a file without a header must still land, the store held ' + JSON.stringify(got.names));
  assert.deepEqual(got.all, [4, 2], 'B: the headerless file must hold its two real links, the store held ' + JSON.stringify(got.all));
  assert.equal(got.line, 'Imported playlist "no-header" with 2 videos. 2 rows were not videos or were repeats - skipped.',
    'B: the headerless file must be counted the same way, it said "' + got.line + '"');

  // C. a format it cannot read: refused out loud, nothing added.
  await p.locator('#plImportFile').setInputFiles(wrongFormat);
  await p.waitForTimeout(1500);
  got = await read();
  assert.deepEqual(got.names, ['bad-import', 'no-header'], 'C: a file it cannot read must add nothing, the store held ' + JSON.stringify(got.names));
  assert.equal(got.line, 'That file could not be read. Use an .m3u playlist or a playlist file made by this app.',
    'C: the refusal must say what it could not read and what it wants instead, it said "' + got.line + '"');
  assert.equal(got.err, '', 'C: the refusal belongs on the card line, not as an error, it said "' + got.err + '"');

  assert.deepEqual(errors, []);
  console.log('PASS a list file imports what it can, counts the rest, and refuses a format it cannot read');
});
