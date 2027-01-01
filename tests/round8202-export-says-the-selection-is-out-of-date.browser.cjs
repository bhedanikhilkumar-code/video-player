// Run: node tests/round8202-export-says-the-selection-is-out-of-date.browser.cjs
// Round 8202: the export card takes a snapshot of the links, which is deliberate - it keeps the ticks a reader made -
// but when the list behind it changes the card still showed "Selected links: 4 of 4" and would have written four links
// the app no longer holds, with only the standing "it is a snapshot" note to say so. It now says the selection is out
// of date and asks for a refresh.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const count = () => p.evaluate(() => (document.getElementById('mediaExportCount349') || {}).textContent || '');
  const note = () => p.evaluate(() => (document.getElementById('mediaExportSnapshot349') || {}).textContent || '');
  const shelf = []; for (let i = 0; i < 4; i++) shelf.push({ url: 'https://a.example/s' + i + '.mp3', name: 'S' + i });
  await p.evaluate((s) => { localStorage.setItem('vp-media-shelf346.v1', JSON.stringify(s)); document.dispatchEvent(new Event('vp-media-shelf346-change')); }, shelf);
  await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('mediaExport349').open = true; document.getElementById('mediaExportRefresh349').click(); });
  await p.waitForTimeout(300);
  assert.match(await count(), /4 of 4/, 'the card took the four saved links: ' + JSON.stringify(await count()));
  assert.doesNotMatch(await note(), /out of date|changed since the selection/, 'a fresh selection is not called stale: ' + JSON.stringify(await note()));
  // empty the shelf behind the card through the shelf's own Remove buttons
  await p.evaluate(() => {
    const card = document.getElementById('mediaShelf346');
    Array.from(card.querySelectorAll('button')).filter(b => /Remove/.test(b.textContent || '')).forEach(b => b.click());
  });
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-media-shelf346.v1') || '[]').length), 0, 'the shelf is empty');
  assert.match(await note(), /changed since the selection/, 'the card says the selection is out of date: ' + JSON.stringify(await note()));
  // refreshing clears the warning and the rows
  await p.evaluate(() => document.getElementById('mediaExportRefresh349').click());
  await p.waitForTimeout(300);
  assert.doesNotMatch(await note(), /changed since the selection/, 'after a refresh the warning is gone: ' + JSON.stringify(await note()));
  assert.match(await count(), /Choose links before exporting/, 'and there is nothing left to select: ' + JSON.stringify(await count()));
  assert.deepEqual(errors, []);
  console.log('PASS the export card says when its selection no longer matches the list');
}).catch(e => { console.error(e); process.exitCode = 1; });
