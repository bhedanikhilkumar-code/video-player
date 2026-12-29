// Round 14378 (w5): a capital letter in the library search killed the page once favourites were folded.
// paintFavs10014 stores the query it drew with in favCapQuery10014, lowercased; the round-w27 re-entry guard in
// applyLibSearch compared that against the box's raw text. With 35 favourites (the fold draws 30), typing "Clip 12"
// never matched, the pass re-entered itself for ever and the page died with "Maximum call stack size exceeded",
// leaving two children, no mark and an empty search line - while the same query in lower case drew both rows and
// "Showing 2 of 35". Measured on the tip, both cases in one run.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, errors }) => {
  const FAV = Array.from({ length: 35 }, (_, i) => ({ id: 'fav' + String(i).padStart(8, '0'), title: 'Clip ' + (i + 1) }));
  await boot();
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ queue: [], favourites: FAV }), 'utf8') });
  await p.waitForTimeout(2000);
  const read = () => p.evaluate(() => ({
    shown: Array.from(document.querySelectorAll('#favList > li')).filter((li) => li.offsetHeight > 0 && !/show all/i.test(li.textContent || '')).length,
    marks: Array.from(document.querySelectorAll('.lshl5558')).map((s) => s.textContent),
    line: ((document.getElementById('libSearchMsg') || {}).textContent || '').trim(),
  }));
  const folded = await p.evaluate(() => Array.from(document.querySelectorAll('#favList > *')).filter((e) => e.offsetHeight > 0).length);
  assert.equal(folded, 31, '35 favourites draw 30 rows and the fold row (' + folded + ')');
  const cases = ['Clip 12', 'CLIP', 'clip 12', 'cLiP'];
  const seen = [];
  for (const q of cases) {
    await p.fill('#libSearch', q);
    await p.waitForTimeout(1000);
    const got = await read();
    seen.push([q, got]);
    assert.deepEqual(errors, [], 'the page is alive for ' + JSON.stringify(q) + ' (' + JSON.stringify(errors.slice(0, 2)) + ')');
    assert.ok(got.marks.length >= 1, 'and marks what it matched for ' + JSON.stringify(q) + ' (' + JSON.stringify(got) + ')');
    assert.ok(/showing \d+ of 35/i.test(got.line), 'and the line says how many of the thirty-five match, for ' + JSON.stringify(q) + ' (' + JSON.stringify(got.line) + ')');
    if (q.toLowerCase() === 'clip 12') assert.equal(got.shown, 2, 'and "Clip 12" in any casing shows its two rows (' + JSON.stringify(got) + ')');
  }
  // the same letters in different cases must read the same: the fix normalises in one place, so nothing depends on
  // the capitals a person typed
  const by = Object.fromEntries(seen.map(([q, got]) => [q, JSON.stringify(got)]));
  assert.equal(by['Clip 12'], by['clip 12'], 'the same word in two casings reads the same (' + JSON.stringify(seen) + ')');
  assert.equal(by['CLIP'], by['cLiP'], 'and so does a mixed casing of one word (' + JSON.stringify(seen) + ')');
  console.log('PASS "Clip 12", "CLIP", "clip 12" and "cLiP" all keep the page alive on a folded list of 35, mark their matches and count them of 35, and all four read the same');
});
