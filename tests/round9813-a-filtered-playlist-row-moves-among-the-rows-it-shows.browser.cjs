// Run: node tests/round9804-a-filtered-playlist-row-moves-among-the-rows-it-shows.browser.cjs
// Round 9813 (playlists lane): Move down on a row the playlist's search was showing swapped it with a row the search
// was hiding, so the list on screen did not change - the number went 1. to 2. and the two rows kept their order. The
// arrow now moves a row to the next row the filters are showing, and it is off when there is none that way. With no
// filter on, nothing changes: the next row is the next row.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Fruit', items: [
      { id: 'aaaaaaaaaa1', title: 'Red apple' },
      { id: 'bbbbbbbbb01', title: 'Blue sky' },
      { id: 'cccccccccc3', title: 'Green apple' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // the rows the person can see, in the order the card shows them
  const shown = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row'))
    .filter((r) => r.style.display !== 'none')
    .map((r) => (r.querySelector('.plv-title') || {}).textContent));
  const nums = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row'))
    .filter((r) => r.style.display !== 'none')
    .map((r) => (r.querySelector('.plv-num') || {}).textContent));
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1'))[0].items.map((x) => x.title));
  const filter = (q) => p.evaluate(async (term) => {
    const inp = document.getElementById('plTxtIn305');
    inp.value = term;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 150));
  }, q);
  const press = (dir) => p.evaluate(async (which) => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row')).filter((r) => r.style.display !== 'none');
    const arrows = Array.prototype.slice.call(rows[0].querySelectorAll('.plv-acts button'));
    const btn = arrows[which];
    const wasDisabled = !!btn.disabled;
    if (!wasDisabled) btn.click();
    await new Promise((r) => setTimeout(r, 250));
    return { wasDisabled };
  }, dir);

  // open the playlist's Videos box and filter it to the two rows that match "apple"
  await p.evaluate(async () => {
    const chip = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item button'))
      .filter((b) => /Videos \(/.test((b.textContent || '').trim()))[0];
    chip.click();
    await new Promise((r) => setTimeout(r, 400));
  });
  await filter('apple');
  assert.deepEqual(await shown(), ['Red apple', 'Green apple'], 'the filter is showing the two apples');
  assert.deepEqual(await nums(), ['1.', '3.'], 'and their positions in the playlist');

  // Move down on the first row the person can see
  const pressed = await press(1);
  assert.equal(pressed.wasDisabled, false, 'Move down is offered on the first row the filter shows');
  assert.deepEqual(await shown(), ['Green apple', 'Red apple'],
    'one Move down swaps the two rows the filter is showing: ' + JSON.stringify(await shown()));
  assert.deepEqual(await stored(), ['Green apple', 'Blue sky', 'Red apple'],
    'and the row the filter was hiding kept its place: ' + JSON.stringify(await stored()));

  // the last row the filter shows has nowhere to go down, so the arrow is off rather than swapping with a hidden row
  const lastDown = await p.evaluate(() => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row')).filter((r) => r.style.display !== 'none');
    const arrows = Array.prototype.slice.call(rows[rows.length - 1].querySelectorAll('.plv-acts button'));
    return { down: !!arrows[1].disabled, up: !!arrows[0].disabled };
  });
  assert.equal(lastDown.down, true, 'Move down is off on the last row the filter shows');
  assert.equal(lastDown.up, false, 'and Move up is offered there');

  // with no filter on, the arrow still moves the row one step. The search is cleared and the box closed and reopened
  // first, so the step starts from a box built with no filter on. Round 9820 made clearing the search repaint the box,
  // so the reopen is no longer the only way back to the full list; it stays because this test is about the arrow.
  await filter('');
  const toggle = () => p.evaluate(async () => {
    const chip = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item button'))
      .filter((b) => /Videos \(/.test((b.textContent || '').trim()))[0];
    chip.click();
    await new Promise((r) => setTimeout(r, 350));
  });
  await toggle();
  await toggle();
  assert.deepEqual(await shown(), ['Green apple', 'Blue sky', 'Red apple'], 'the full list in the order the moves left it');
  await press(1);
  assert.deepEqual(await shown(), ['Blue sky', 'Green apple', 'Red apple'],
    'unfiltered, Move down still moves the row one place: ' + JSON.stringify(await shown()));
  assert.deepEqual(await stored(), ['Blue sky', 'Green apple', 'Red apple'], 'and that is what the device holds');
  console.log('PASS a filtered playlist row moves among the rows it shows');
}).catch((e) => { console.error(e); process.exitCode = 1; });
