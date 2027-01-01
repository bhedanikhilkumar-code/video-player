// The export card said "Only links and names are exported, not videos" and then wrote a plain link
// list with no names in it at all - the M3U keeps each name, the plain list holds the links alone.
// A file that holds less than the card promised is worse than a refusal, because it gets trusted as
// a backup. The card now says which format keeps the names, and this checks the words against the
// file the card actually builds.
// Round 9454.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([
      { url: 'https://media.example.test/one.mp4', name: 'First clip' },
      { url: 'https://media.example.test/two.mp4', name: 'Second clip' }
    ]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { document.getElementById('mediaExport349').open = true; });
  await p.waitForTimeout(600);

  const read = () => p.evaluate(() => ({
    hint: document.getElementById('mediaExportHint349').textContent.trim(),
    count: document.getElementById('mediaExportCount349').textContent.trim(),
    preview: document.getElementById('mediaExportPreview349').value
  }));

  let s = await read();
  assert.match(s.hint, /Only links are exported, never the videos/, 'the card says what leaves (' + s.hint + ')');
  assert.match(s.hint, /an M3U keeps each link's name, a plain list holds the links alone/, 'and which format keeps the names (' + s.hint + ')');
  assert.equal(/Only links and names are exported/.test(s.hint), false, 'it no longer promises names in a plain list');
  assert.equal(s.count, 'Selected links: 2 of 2', 'both saved links are in the selection (' + s.count + ')');

  // The plain list the card builds holds the links alone, which is what the new words say.
  await p.evaluate(() => {
    const sel = document.getElementById('mediaExportFormat349');
    sel.value = 'txt';
    sel.dispatchEvent(new Event('change'));
  });
  await p.waitForTimeout(300);
  s = await read();
  assert.match(s.preview, /https:\/\/media\.example\.test\/one\.mp4/, 'the plain list holds the link (' + s.preview + ')');
  assert.equal(/First clip/.test(s.preview), false, 'and not the name (' + s.preview + ')');

  // The M3U does keep the name, so the same two links are not lost from the other format.
  await p.evaluate(() => {
    const sel = document.getElementById('mediaExportFormat349');
    sel.value = 'm3u';
    sel.dispatchEvent(new Event('change'));
  });
  await p.waitForTimeout(300);
  s = await read();
  assert.match(s.preview, /#EXTM3U/, 'the M3U is an M3U (' + s.preview.slice(0, 40) + ')');
  assert.match(s.preview, /First clip/, 'and it keeps the name (' + s.preview + ')');
});
