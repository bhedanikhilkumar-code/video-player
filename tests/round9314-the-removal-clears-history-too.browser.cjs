// Round 9314: the unavailable-video removal clears Recently watched too, and Undo brings it back.
//
// The check gathers dead videos from the queue, favourites, Watch later, playlists and History. The button that
// follows says "Remove them from my lists", and the removal filtered four of those five - History was gathered but
// never filtered. So a video found only in Recently watched stayed in the list while the card said "Unavailable
// video removed: 1", and the Undo beside it had no History to put back either. History is a list the button names,
// so it is removed with the others and restored by the same Undo.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: 'aaaaaaaaaaa', title: 'Gone video' }] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // The thumbnail probe is stubbed: the sentinel id answers as a real 480px picture, every other id as the 120px
  // grey one YouTube returns for a video that is gone.
  await p.evaluate(() => {
    window.Image = class {
      constructor() { this.naturalWidth = 0; }
      set src(v) { const id = String(v).split('/vi/')[1].split('/')[0]; this.naturalWidth = id === 'dQw4w9WgXcQ' ? 480 : 120; setTimeout(() => { if (this.onload) this.onload(); }, 0); }
      get src() { return ''; }
    };
    const c = document.getElementById('deadCard'); if (c) c.open = true;
  });
  await p.waitForTimeout(400);
  const msg = () => p.evaluate(() => (document.getElementById('dvMsg') || {}).textContent.replace(/\s+/g, ' ').trim());
  const hist = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map(x => x.id));

  await p.evaluate(() => document.getElementById('dvGo').click());
  await p.waitForFunction(() => /unavailable/i.test((document.getElementById('dvMsg') || {}).textContent || ''), null, { timeout: 30000 });
  assert.equal(await msg(), '1 looks unavailable:', 'the check found the history-only video');
  assert.deepEqual(await hist(), ['aaaaaaaaaaa'], 'and it is in Recently watched before the removal');

  await p.locator('#dvRows button').first().click();
  await p.waitForTimeout(600);
  assert.equal(await msg(), 'Unavailable video removed: 1', 'the card reports the removal: ' + await msg());
  assert.deepEqual(await hist(), [], 'and the video is gone from Recently watched, the list the button names');

  // The Undo puts back everything the removal took, History included.
  await p.locator('#vpToast .vp-undo').click();
  await p.waitForTimeout(600);
  assert.deepEqual(await hist(), ['aaaaaaaaaaa'], 'Undo brings the video back to Recently watched');

  console.log('PASS the unavailable-video removal clears Recently watched and Undo restores it');
}).catch(error => { console.error(error); process.exitCode = 1; });
