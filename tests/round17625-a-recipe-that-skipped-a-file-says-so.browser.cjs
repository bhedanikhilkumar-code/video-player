// Round 17625 (w3-storage): a recipe restore that skipped a file says so on the status line.
// Measured on the tip: a two-file recipe with one file on the device restored and said only "Recipe restored. Press
// Play when ready." while the review list beside it said "Matched: 1 / 2" and named the missing file.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fs = require('fs');
  const a = fs.readFileSync('tests/fixtures/w17-two-seconds.mp4');
  const b = fs.readFileSync('tests/fixtures/w30-two-seconds.webm');
  const recipe = { format: 'vp-local-playlist', version: 1, files: [{ name: 'w17-two-seconds.mp4', size: a.length }, { name: 'w30-two-seconds.webm', size: b.length }], index: 0, position: 0 };
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [], pls: [] }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    await p.setInputFiles('#recipeJSON276', { name: 'local-playlist.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(recipe)) });
    await p.waitForTimeout(900);
  };
  const status = () => p.evaluate(() => String((document.getElementById('recipeStatus276') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const apply = async (files) => {
    await p.setInputFiles('#recipeMedia276', files);
    await p.waitForTimeout(1200);
    const clicked = await p.evaluate(() => { const b = document.getElementById('recipeApply276'); if (!b || b.disabled) return 'disabled'; b.click(); return 'clicked'; });
    assert.equal(clicked, 'clicked', 'the Restore matched files chip was there to press');
    await p.waitForTimeout(1200);
    return status();
  };
  // One file of two on the device: the line must say the restore came back short.
  await seed();
  let line = await apply([{ name: 'w17-two-seconds.mp4', mimeType: 'video/mp4', buffer: a }]);
  assert.match(line, /Recipe restored/, 'the restore still says it restored: ' + JSON.stringify(line));
  assert.match(line, /w30-two-seconds\.webm/, 'and names the file it could not find: ' + JSON.stringify(line));
  assert.match(line, /1 \/ 2/, 'and says how many of how many came back: ' + JSON.stringify(line));
  // Control: both files matched, the old sentence and nothing about a gap.
  await seed();
  line = await apply([{ name: 'w17-two-seconds.mp4', mimeType: 'video/mp4', buffer: a }, { name: 'w30-two-seconds.webm', mimeType: 'video/webm', buffer: b }]);
  assert.match(line, /Recipe restored\. Press Play when ready\./, 'a full restore keeps its sentence: ' + JSON.stringify(line));
  assert.doesNotMatch(line, /Missing or ambiguous/, 'and claims no gap when there is none: ' + JSON.stringify(line));
  assert.deepEqual(errors, []);
  console.log('PASS a recipe that skipped a file says so');
}).catch((e) => { console.error(e); process.exitCode = 1; });
