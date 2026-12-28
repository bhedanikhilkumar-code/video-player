// Run: node tests/round10001-the-row-remove-really-removes.browser.cjs
// Round 10001 (playlists lane): the Videos box's row ✕ is labelled "Remove from playlist" and says "Removed from the
// playlist." - and it moved the video to the END of the list instead of removing it. savePlaylists merges this tab's
// copy with the stored one so a video another tab added is not dropped; the merge could not tell that apart from a
// video this tab deliberately removed, still found it missing, and appended it back. Measured on the base: removing the
// first of three videos left the store at Second, Third, First.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Study', items: [
      { id: 'aaaaaaaaaa1', title: 'First' },
      { id: 'bbbbbbbbb01', title: 'Second' },
      { id: 'cccccccccc3', title: 'Third' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const openBox = () => p.evaluate(async () => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item button'))
      .filter((x) => /Videos \(/.test((x.textContent || '').trim()))[0];
    if (b) b.click();
    await new Promise((r) => setTimeout(r, 400));
  });
  const rows = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row'))
    .map((r) => (r.querySelector('.plv-title') || {}).textContent));
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1'))[0].items.map((x) => x.title));
  // a save can land a moment after the click on a loaded box: read the end state rather than the instant
  const until = async (fn, want, ms) => {
    const end = Date.now() + (ms || 3000);
    let got = await fn();
    while (JSON.stringify(got) !== JSON.stringify(want) && Date.now() < end) {
      await p.waitForTimeout(100);
      got = await fn();
    }
    return got;
  };
  const removeRow = (idx) => p.evaluate(async (i) => {
    const row = document.querySelectorAll('.plv-box .plv-row')[i];
    const x = Array.prototype.slice.call(row.querySelectorAll('.plv-acts .chip'))
      .filter((b) => (b.textContent || '').trim() === '\u2715')[0];
    if (!x) return { found: false };
    x.click();
    await new Promise((r) => setTimeout(r, 600));
    return { found: true };
  }, idx);

  await openBox();
  assert.deepEqual(await rows(), ['First', 'Second', 'Third'], 'the box shows all three');

  const first = await removeRow(0);
  assert.equal(first.found, true, 'the remove chip is on the first row');
  assert.deepEqual(await until(store, ['Second', 'Third']), ['Second', 'Third'],
    'the removed video is gone from the store, not moved to the end: ' + JSON.stringify(await store()));
  assert.deepEqual(await until(rows, ['Second', 'Third']), ['Second', 'Third'],
    'and gone from the box: ' + JSON.stringify(await rows()));

  // the middle one, because a first-row-only fix would pass the check above and still be wrong
  const mid = await removeRow(0);
  assert.equal(mid.found, true, 'the remove chip is on the row that is now first');
  assert.deepEqual(await until(store, ['Third']), ['Third'], 'removing the new first row leaves the last one: ' + JSON.stringify(await store()));

  // and it stays removed across a reload, which is the half the old behaviour failed
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  assert.deepEqual(await until(store, ['Third']), ['Third'], 'the removal survives the reload: ' + JSON.stringify(await store()));
  await openBox();
  assert.deepEqual(await until(rows, ['Third']), ['Third'], 'and the box still shows one video: ' + JSON.stringify(await rows()));
  console.log('PASS the row remove really removes');
}).catch((e) => { console.error(e); process.exitCode = 1; });
