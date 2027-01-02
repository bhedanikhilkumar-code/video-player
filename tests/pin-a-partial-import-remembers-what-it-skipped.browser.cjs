/* Round: a playlist that dropped rows says so after a reload.

   Measured on the base: a .m3u of 8 non-blank lines holding two real links imports as "bad-import" with 2 videos and says
   "Imported playlist "bad-import" with 2 videos. 6 rows were not videos or were repeats - skipped." Once the page is
   reloaded that sentence is gone (plMsg falls back to its hint), and the playlist row shows only its count - so a person who
   reloads before reading the toast has a playlist that silently dropped six rows and no way to learn it.

   This guard holds the fix to the shape it was asked for: the skipped count lives with the playlist, and the row that
   already shows the playlist's count says it in the same words the toast used. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const file = path.join(os.tmpdir(), 'bad-import.m3u');
  fs.writeFileSync(file, [
    '1. First real', 'https://youtu.be/dQw4w9WgXcQ',
    'garbage line one', 'not a url at all',
    '2. Second real', 'https://youtu.be/9bZkp7q19f0',
    'junk', '??', ''
  ].join('\n'));

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 45000 });
  await p.evaluate(() => { document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(400);

  await p.locator('#plImportFile').setInputFiles(file);
  await p.waitForTimeout(1200);
  const said = await p.evaluate(() => ((document.getElementById('plMsg') || {}).textContent || '').trim());
  assert.match(said, /6 rows were not videos or were repeats - skipped\./, 'premise: the import must announce what it skipped, it said "' + said + '"');

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 45000 });
  await p.evaluate(() => { document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.evaluate(() => { const t = [...document.querySelectorAll('button,[role="tab"],a')].filter((b) => b.offsetParent && (b.textContent || '').trim() === 'Playlists')[0]; if (t) t.click(); });
  await p.waitForTimeout(600);

  const row = await p.evaluate(() => {
    const list = document.getElementById('plList');
    return list ? (list.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  assert.match(row, /bad-import/, 'premise: the imported playlist must have a row after the reload, the list read "' + row.slice(0, 120) + '"');
  assert.match(row, /6 rows were not videos or were repeats - skipped\./,
    'after a reload the playlist must still say how many rows it skipped, its row read "' + row + '"');

  const store = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0] || {});
  assert.equal(store.items.length, 2, 'the playlist itself must still hold the two real videos, it held ' + JSON.stringify((store.items || []).length));
  assert.deepEqual(errors, []);
  console.log('PASS the playlist remembers the rows its import skipped, across a reload');
});
