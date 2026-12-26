// Run: node tests/round9820-a-videos-box-rebuilt-under-a-search-can-be-cleared.browser.cjs
// Round 9820 (playlists lane): a Videos box rebuilt while the search was on held only the rows the search matched, and
// the search box's own handler could only toggle rows that already existed - so clearing the search left the other
// videos hidden, while the card says "clear the search to see them all". The search box repaints the box now, so the
// query and the rows agree in both directions and the "nothing matches" line is written by the builder alone.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Fruit', items: [
      { id: 'aaaaaaaaaa1', title: 'Red apple' },
      { id: 'bbbbbbbbb01', title: 'Blue sky' },
      { id: 'cccccccccc3', title: 'Green apple' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const shown = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row'))
    .filter((r) => r.style.display !== 'none')
    .map((r) => (r.querySelector('.plv-title') || {}).textContent));
  const built = () => p.evaluate(() => document.querySelectorAll('.plv-box .plv-row').length);
  const note = () => p.evaluate(() => { const n = document.querySelector('.plv-box .plv-empty'); return n ? n.textContent : null; });
  const chip = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item button')).filter((x) => /Videos \(/.test((x.textContent || '').trim()))[0];
    return b ? b.textContent.trim() : null;
  });
  const focusedInSearch = () => p.evaluate(() => document.activeElement === document.getElementById('plTxtIn305'));

  // open the Videos box
  await p.evaluate(async () => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item button')).filter((x) => /Videos \(/.test((x.textContent || '').trim()))[0];
    b.click();
    await new Promise((r) => setTimeout(r, 400));
  });
  assert.deepEqual(await shown(), ['Red apple', 'Blue sky', 'Green apple'], 'the box opens on all three videos');

  // narrow to the two apples, then move one: the move rebuilds the box while the search is on
  await p.locator('#plTxtIn305').fill('apple');
  await p.waitForTimeout(250);
  assert.deepEqual(await shown(), ['Red apple', 'Green apple'], 'the search narrows the box to the two apples');
  assert.equal(await focusedInSearch(), true, 'typing leaves the caret in the search box');
  await p.evaluate(async () => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row')).filter((r) => r.style.display !== 'none');
    Array.prototype.slice.call(rows[0].querySelectorAll('.plv-acts button'))[1].click();
    await new Promise((r) => setTimeout(r, 400));
  });
  assert.equal(await built(), 2, 'the move rebuilt the box under the search, so it holds the two matching rows');

  // clearing the search must bring every video back, in place
  await p.locator('#plTxtIn305').fill('');
  await p.waitForTimeout(300);
  assert.deepEqual(await shown(), ['Green apple', 'Blue sky', 'Red apple'],
    'clearing the search shows every video again: ' + JSON.stringify(await shown()));
  assert.equal(await note(), null, 'and the box is not left saying nothing matches');
  assert.equal(await focusedInSearch(), true, 'the caret stays in the search box after the box is repainted');

  // the empty answer, and coming back from it
  await p.locator('#plTxtIn305').fill('zzz');
  await p.waitForTimeout(250);
  assert.deepEqual(await shown(), [], 'a search that matches nothing shows no rows');
  assert.match(String(await note()), /clear the search to see them all/, 'and says how to get them back: ' + JSON.stringify(await note()));
  assert.equal(await chip(), '🎬 Videos (3)', 'the chip keeps the playlist\'s true count, not the number of matches');
  await p.locator('#plTxtIn305').fill('');
  await p.waitForTimeout(300);
  assert.deepEqual(await shown(), ['Green apple', 'Blue sky', 'Red apple'], 'and clearing it brings all three back');
  assert.equal(await note(), null, 'with the nothing-matches line gone');
  assert.equal(await chip(), '🎬 Videos (3)', 'and the count still true');
  console.log('PASS a Videos box rebuilt under a search can be cleared in place');
}).catch((e) => { console.error(e); process.exitCode = 1; });
