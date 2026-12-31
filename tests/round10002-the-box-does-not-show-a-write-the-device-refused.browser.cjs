// Run: node tests/round10002-the-box-does-not-show-a-write-the-device-refused.browser.cjs
// Round 10002 (playlists lane): the Videos box's row ▲ and ✕ write the playlist and then leave the box showing a change
// the device refused. Round 8773 gave the library lists the rule that a refused write leaves every list exactly as the
// store holds it, so no path can show a row the device did not take; this box never got it. Measured with the device
// refusing every playlist write: a refused move shows the new order, a refused remove takes the row off the page, and
// both are back the way they were at the next open with only the storage warning to explain it.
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
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');
  const chip = (idx, text) => p.evaluate(async (want) => {
    const row = document.querySelectorAll('.plv-box .plv-row')[want[0]];
    if (!row) return { found: false };
    const b = Array.prototype.slice.call(row.querySelectorAll('.plv-acts .chip'))
      .filter((x) => (x.textContent || '').trim() === want[1])[0];
    if (!b) return { found: false, chips: Array.prototype.slice.call(row.querySelectorAll('.plv-acts .chip')).map((x) => (x.textContent || '').trim()) };
    b.click();
    await new Promise((r) => setTimeout(r, 500));
    return { found: true };
  }, [idx, text]);

  await openBox();
  assert.deepEqual(await rows(), ['First', 'Second', 'Third'], 'the box shows all three');

  // the device refuses every playlist write from here on
  await p.evaluate(() => {
    window.__realSet10002 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError');
      return window.__realSet10002.call(this, k, v);
    };
  });

  // 1. a refused move
  const up = await chip(2, '\u25b2');
  assert.equal(up.found, true, 'the up arrow is on the third row: ' + JSON.stringify(up.chips));
  assert.ok(/Could not save/.test(await msg()), 'the card says the device refused the write: ' + JSON.stringify(await msg()));
  assert.deepEqual(await rows(), ['First', 'Second', 'Third'],
    'the box shows the order the device kept, not the move it refused: ' + JSON.stringify(await rows()));
  assert.deepEqual(await store(), ['First', 'Second', 'Third'], 'and the store is unchanged');

  // 2. a refused remove
  // Round 15588 (w2): the remove chip's glyph is an inline svg now, so the chip's text is empty and a lookup by "\u2715"
  // found nothing - measured on the base, the row's chips read ["\u25b2","\u25bc",""]. It is found by the label it carries.
  const chipByLabel = (idx, label) => p.evaluate(async (want) => {
    const row = document.querySelectorAll('.plv-box .plv-row')[want[0]];
    if (!row) return { found: false };
    const b = Array.prototype.slice.call(row.querySelectorAll('.plv-acts .chip'))
      .filter((x) => ((x.getAttribute('aria-label') || '').indexOf(want[1]) === 0))[0];
    if (!b) return { found: false, chips: Array.prototype.slice.call(row.querySelectorAll('.plv-acts .chip')).map((x) => x.getAttribute('aria-label') || (x.textContent || '').trim()) };
    b.click();
    await new Promise((r) => setTimeout(r, 500));
    return { found: true };
  }, [idx, label]);
  const x = await chipByLabel(0, 'Remove from playlist');
  assert.equal(x.found, true, 'the remove chip is on the first row: ' + JSON.stringify(x.chips));
  assert.deepEqual(await rows(), ['First', 'Second', 'Third'],
    'the row the device refused to drop is still on the page: ' + JSON.stringify(await rows()));
  assert.deepEqual(await store(), ['First', 'Second', 'Third'], 'and the store still holds all three');

  // with the writer working both really happen, so the guard refuses the refusal and not the chips
  await p.evaluate(() => { Storage.prototype.setItem = window.__realSet10002; });
  await chip(2, '\u25b2');
  assert.deepEqual(await rows(), ['First', 'Third', 'Second'], 'with the store working the move shows: ' + JSON.stringify(await rows()));
  assert.deepEqual(await store(), ['First', 'Third', 'Second'], 'and it is written: ' + JSON.stringify(await store()));
  await chipByLabel(0, 'Remove from playlist');
  assert.deepEqual(await rows(), ['Third', 'Second'], 'and the remove shows: ' + JSON.stringify(await rows()));
  assert.deepEqual(await store(), ['Third', 'Second'], 'and it is written: ' + JSON.stringify(await store()));
  console.log('PASS the box does not show a write the device refused');
}).catch((e) => { console.error(e); process.exitCode = 1; });
