// Run: node tests/round12614-a-playlist-search-finds-the-name-the-row-shows.browser.cjs
// Round 12614 (playlists lane): every label on a playlist row prints the name the person gave a video
// (round 10093 made that one name for the row and all its buttons), but the search box at the top of the
// same box matched the raw title only - so a video the person renamed could not be found by the name
// printed on its own row, and the card answered "No video in this playlist matches the search".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Course', items: [
      { id: 'aaaaaaaaaa1', title: 'Old title' },
      { id: 'bbbbbbbbb01', title: 'Blue sky' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, customNames480: { 'aaaaaaaaaa1': 'Kumar live' } }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const shown = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row'))
    .filter((r) => r.style.display !== 'none')
    .map((r) => (r.querySelector('.plv-title') || {}).textContent));
  const note = () => p.evaluate(() => { const n = document.querySelector('.plv-box .plv-empty'); return n ? n.textContent : null; });

  await p.evaluate(async () => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item button')).filter((x) => /Videos \(/.test((x.textContent || '').trim()))[0];
    b.click();
    await new Promise((r) => setTimeout(r, 400));
  });
  assert.deepEqual(await shown(), ['Kumar live', 'Blue sky'], 'the row prints the name the person gave the video');

  await p.locator('#plTxtIn305').fill('kumar');
  await p.waitForTimeout(300);
  assert.deepEqual(await shown(), ['Kumar live'], 'the search finds the video by the name its row shows: ' + JSON.stringify(await shown()));
  assert.equal(await note(), null, 'and the box does not say nothing matches: ' + await note());

  await p.locator('#plTxtIn305').fill('old title');
  await p.waitForTimeout(300);
  assert.deepEqual(await shown(), ['Kumar live'], 'the title it was saved with still finds it: ' + JSON.stringify(await shown()));

  await p.locator('#plTxtIn305').fill('zzz');
  await p.waitForTimeout(300);
  assert.deepEqual(await shown(), [], 'a word in neither name still matches nothing');
  assert.match(await note() || '', /matches the search/, 'and the empty answer still says so: ' + await note());

  await p.locator('#plTxtIn305').fill('');
  await p.waitForTimeout(300);
  assert.deepEqual(await shown(), ['Kumar live', 'Blue sky'], 'clearing the search brings both back');
  assert.deepEqual(errors, []);
  console.log('PASS a playlist search finds the name the row shows');
}).catch(error => { console.error(error); process.exitCode = 1; });
