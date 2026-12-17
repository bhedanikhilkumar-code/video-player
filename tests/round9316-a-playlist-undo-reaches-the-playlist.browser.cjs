// Round 9316: the playlist Undo puts the playlist back, instead of saying it did.
//
// Saving a playlist rebuilt the playlist list out of the merge's own copies, so the object a card's Undo was holding
// became detached from the list the app shows and saves. Pressing Undo after Reverse order (and after Shuffle order,
// Duplicates removed, Remove watched, Keep the first N, Merge and Split) then edited that detached copy: the card kept
// the new order, the store kept the new order, and the note said "Playlist restored". A reload showed the new order,
// so the note was simply wrong. The merge keeps the objects now and updates them in place, so the Undo reaches the
// playlist the person is looking at.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Lesson', items: [
      { id: 'fff00000001', title: 'c' }, { id: 'fff00000002', title: 'a' }, { id: 'fff00000003', title: 'b' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const stored = () => p.evaluate(() => ((JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0] || {}).items || []).map(x => x.id));
  // The card draws one cover per video, in the playlist's order: the first cover is the first video.
  const shown = () => p.evaluate(() => {
    const im = document.querySelector('#plList .pl-item .pl-cover img');
    return im ? im.getAttribute('src').split('/vi/')[1].split('/')[0] : 'none';
  });
  const reverse = () => p.evaluate(async () => {
    const chips = () => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-acts button'));
    const more = chips().filter(b => /^More/.test((b.textContent || '').trim()))[0];
    more.click(); await new Promise(r => setTimeout(r, 300));
    chips().filter(x => (x.textContent || '').trim() === 'Reverse order')[0].click();
    await new Promise(r => setTimeout(r, 800));
  });

  assert.deepEqual(await stored(), ['fff00000001', 'fff00000002', 'fff00000003'], 'the playlist starts in its saved order');
  await reverse();
  assert.deepEqual(await stored(), ['fff00000003', 'fff00000002', 'fff00000001'], 'Reverse order reaches the store');
  assert.equal(await shown(), 'fff00000003', 'and the card shows the new first video');

  // The Undo must reach the same playlist the card and the store hold.
  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent.slice(0, 20)), 'Playlist restored', 'the Undo says what it did');
  assert.equal(await shown(), 'fff00000001', 'and the card is back in the saved order');
  assert.deepEqual(await stored(), ['fff00000001', 'fff00000002', 'fff00000003'], 'with the store back in the saved order too');

  // A reload agrees with the note: this is the half that was wrong before.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await stored(), ['fff00000001', 'fff00000002', 'fff00000003'], 'and the restored order survives a reload');
  assert.equal(await shown(), 'fff00000001', 'the card agrees after the reload');

  assert.deepEqual(errors, []);
  console.log('PASS the playlist Undo reaches the playlist, the store and the next reload');
}).catch(e => { console.error(e); process.exitCode = 1; });
