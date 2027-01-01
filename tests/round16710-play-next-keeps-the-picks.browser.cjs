/* Round (w6): the Play next chip cleared the pick set after moving the rows, while Watch later and Favourite picked keep it
   (round 16684) - three rows picked, "Play next" moved them and the line fell back to "Tap videos to pick them." with every
   mark gone, over rows that never left the queue. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, qPick: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [
        { id: 'aaaaaaaaaaa', title: 'Alpha clip' },
        { id: 'bbbbbbbbbbb', title: 'Beta clip' },
        { id: 'ccccccccccc', title: 'Gamma clip' },
      ],
      favs: [], later: [], hist: [], playlists: [],
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  const count = () => p.evaluate(() => {
    const el = document.getElementById('qPickCount');
    return el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  const pickedRows = () => p.evaluate(() => Array.from(document.querySelectorAll('#queueList li'))
    .filter((li) => li.classList.contains('q-picked')).length);
  const note = () => p.evaluate(() => {
    const host = document.getElementById('vpToast');
    if (!host || !host.classList.contains('show')) return '';
    const t = host.querySelector('.vp-toast-text3391');
    return (t ? (t.innerText || t.textContent || '') : '').replace(/\s+/g, ' ').trim();
  });
  const clearNote = async () => {
    for (let k = 0; k < 70; k++) {
      if (!(await note())) return true;
      await p.evaluate(() => {
        const host = document.getElementById('vpToast');
        if (!host || !host.classList.contains('show')) return;
        const close = host.querySelector('.vp-close, .vp-toast-close, [aria-label="Dismiss"], [aria-label="Close"]');
        if (close) close.click();
      });
      await p.waitForTimeout(150);
    }
    return false;
  };
  const press = async (id) => {
    await clearNote();
    await p.evaluate((i) => { document.getElementById(i).click(); }, id);
    let n = '';
    for (let k = 0; k < 16; k++) { n = await note(); if (n) break; await p.waitForTimeout(200); }
    return n;
  };
  const store = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { queue: (lib.queue || []).map((r) => r.title), favs: (lib.favs || []).length, later: (lib.later || []).length };
  });

  await press('qPickAllBtn');
  assert.equal(await count(), '3 picked', 'three rows are picked: ' + JSON.stringify(await count()));
  assert.equal(await pickedRows(), 3, 'and every row shows its picked mark');

  // The chip under test: the rows stay in the queue, so their picks stay with them.
  const next = await press('qPickNextBtn');
  console.log('Play next: ' + JSON.stringify({ note: next, count: await count(), rows: await pickedRows(), store: await store() }));
  assert.match(next, /play next|moved 3 videos to the top/i, 'the Play next chip says what it did: ' + JSON.stringify(next));
  assert.equal((await store()).queue.length, 3, 'the three rows are still in the queue: ' + JSON.stringify(await store()));
  assert.equal(await count(), '3 picked', 'the picks are still there after Play next: ' + JSON.stringify(await count()));
  assert.equal(await pickedRows(), 3, 'and the rows still show their picked mark');

  // One pick, second job: the same picks go to favourites without picking them again.
  const favs = await press('qPickFavBtn');
  assert.match(favs, /Added picked to favourites \(\+3\)/, 'the favourites chip takes the same picks: ' + JSON.stringify(favs));
  assert.equal((await store()).favs, 3, 'and the three rows are favourites now: ' + JSON.stringify(await store()));

  // A row that actually leaves the queue still takes its pick with it.
  const removed = await press('qPickRemoveBtn');
  assert.match(removed, /Removed 3 videos from the queue/, 'the Remove chip says what it removed: ' + JSON.stringify(removed));
  assert.equal((await store()).queue.length, 0, 'the queue is empty: ' + JSON.stringify(await store()));
  assert.equal(await count(), 'Tap videos to pick them.', 'and no pick is left behind: ' + JSON.stringify(await count()));
});
