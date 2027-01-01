// Run: node tests/round14596-a-playlist-undo-says-so.browser.cjs
// Round 14596 (w19): undo a playlist delete and the card's line says what happened. The delete writes "Deleted." on
// the playlists card; the undo put the playlist back and toasted "Playlist restored", but that line kept saying
// "Deleted." - the last word the card had about a playlist that is there again.
//
// What this guard does NOT cover: the toast's own words (round 7360 already guards its refusals).
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Alpha', items: [{ id: 'aaaaaaaaaaa', title: 'A one' }, { id: 'bbbbbbbbbbb', title: 'B two' }] },
      { name: 'Beta', items: [{ id: 'ccccccccccc', title: 'C three' }] }
    ]));
  });
  await boot();
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((x) => x.name + ':' + (x.items || []).length));
  const line = () => p.evaluate(() => { const e = document.getElementById('plMsg'); return e ? (e.textContent || '').trim() : ''; });
  assert.deepEqual(await store(), ['Alpha:2', 'Beta:1'], 'the two seeded playlists are the start state');
  // delete Alpha through its own More menu, answering the confirm with its Delete chip
  await p.evaluate(() => {
    const row = Array.from(document.querySelectorAll('#plList > *')).find((r) => (r.textContent || '').indexOf('Alpha') !== -1);
    Array.from(row.querySelectorAll('button')).find((b) => (b.textContent || '').indexOf('More') === 0).click();
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const row = Array.from(document.querySelectorAll('#plList > *')).find((r) => (r.textContent || '').indexOf('Alpha') !== -1);
    Array.from(row.querySelectorAll('button')).find((b) => (b.textContent || '').trim() === 'Delete' && b.getBoundingClientRect().height > 0).click();
  });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const cs = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip'));
    (cs.find((c) => (c.textContent || '').trim() === 'Delete') || cs[cs.length - 1]).click();
  });
  await p.waitForTimeout(900);
  assert.deepEqual(await store(), ['Beta:1'], 'the delete removed Alpha');
  /* Round 17219 (lane w27) repair: each of these read the card's line once, 900 ms after the press, so a loaded box that
     wrote it later made the guard red on an app that was right. Each read now waits for its sentence, up to 3 s, and the
     assertions are unchanged. */
  await p.waitForFunction(() => ((document.getElementById('plMsg') || {}).textContent || '').trim() === 'Deleted.',null,  { timeout: 3000 }).catch(() => {});
  assert.equal(await line(), 'Deleted.', 'the delete says so on the card');
  // undo it
  const undoClicked = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').indexOf('Undo (Alt+Z)') === 0);
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(undoClicked, 'the delete offers an Undo');
  await p.waitForTimeout(900);
  assert.deepEqual(await store(), ['Alpha:2', 'Beta:1'], 'the undo put Alpha back with both videos');
  assert.notEqual(await line(), 'Deleted.', 'the card no longer says the playlist is deleted');
  await p.waitForFunction(() => ((document.getElementById('plMsg') || {}).textContent || '').trim() === 'Playlist restored',null,  { timeout: 3000 }).catch(() => {});
  assert.equal(await line(), 'Playlist restored', 'the card says the playlist is back');
  process.exit(0);
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
