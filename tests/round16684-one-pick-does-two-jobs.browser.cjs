// Round 16680 (lane w27, library queue pick bar): one pick does two jobs.
//
// Measured on c8f86a11a with three rows in the queue and the pick bar's All pressed ("3 picked", every row marked
// q-picked):
//
//   "Watch later"        "Saved 3 videos to Watch later - press Alt+Z to undo."   the line then read
//                                                                                 "Tap videos to pick them." and every
//                                                                                 row lost its picked mark
//   "Favourite picked"   the picks were kept: the line stayed "3 picked"
//
// So the same three rows could be favourited and then saved for later in one order, and not in the other. The picks
// stay after Watch later now, and a row that actually leaves the queue still takes its pick with it.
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
    .filter((li) => li.classList.contains('q-picked'))
    .map((li) => (li.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 20)));
  const note = () => p.evaluate(() => {
    const host = document.getElementById('vpToast');
    if (!host || !host.classList.contains('show')) return '';
    const t = host.querySelector('.vp-toast-text3391');
    return (t ? (t.innerText || t.textContent || '') : '').replace(/\s+/g, ' ').trim();
  });
  const clearNote = async () => {
    for (let k = 0; k < 70; k++) {
      if (!(await note())) return true;
      // An undo note holds the line for ten seconds; its own dismiss chip closes it at once.
      await p.evaluate(() => {
        const host = document.getElementById('vpToast');
        if (!host || !host.classList.contains('show')) return;
        const close = host.querySelector('.vp-close, .vp-toast-close, [aria-label="Dismiss"], [aria-label="Close"]');
        if (close) close.click();
      });
      await p.waitForTimeout(200);
    }
    return false;
  };
  const press = async (id) => {
    const cleared = await clearNote();
    assert.equal(cleared, true, 'the last note cleared the line before the press (' + id + ')');
    const drawn = await p.evaluate((i) => {
      const b = document.getElementById(i);
      if (!b) return { there: false, drawn: false };
      const r = b.getBoundingClientRect();
      return { there: true, drawn: r.width > 0 && r.height > 0 };
    }, id);
    assert.equal(drawn.drawn, true, 'the chip ' + id + ' is drawn and pressable: ' + JSON.stringify(drawn));
    await p.evaluate((i) => { document.getElementById(i).click(); }, id);
    let n = '';
    for (let k = 0; k < 16; k++) { n = await note(); if (n) break; await p.waitForTimeout(200); }
    return n;
  };
  const store = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { later: (lib.later || []).length, favs: (lib.favs || []).length, queue: (lib.queue || []).length };
  });

  const all = await press('qPickAllBtn');
  console.log('All: ' + JSON.stringify({ note: all, count: await count(), rows: await pickedRows() }));
  assert.equal(await count(), '3 picked', 'three rows are picked: ' + JSON.stringify(await count()));
  assert.equal((await pickedRows()).length, 3, 'and every row shows its picked mark');

  // One pick, first job: Watch later.
  const later = await press('qPickLaterBtn');
  console.log('Watch later: ' + JSON.stringify({ note: later, count: await count(), rows: await pickedRows(), store: await store() }));
  assert.match(later, /Saved 3 videos to Watch later/, 'the Watch later chip says what it saved: ' + JSON.stringify(later));
  assert.equal((await store()).later, 3, 'and the three rows are in Watch later: ' + JSON.stringify(await store()));
  assert.equal(await count(), '3 picked', 'the picks are still there after saving them for later: ' + JSON.stringify(await count()));
  assert.equal((await pickedRows()).length, 3, 'and the rows still show their picked mark: ' + JSON.stringify(await pickedRows()));

  // One pick, second job: the same rows go to favourites without picking them again.
  const favs = await press('qPickFavBtn');
  console.log('Favourite picked: ' + JSON.stringify({ note: favs, count: await count(), store: await store() }));
  assert.match(favs, /Added picked to favourites \(\+3\)/, 'the favourites chip takes the same picks: ' + JSON.stringify(favs));
  const both = await store();
  assert.equal(both.favs, 3, 'and the three rows are favourites now: ' + JSON.stringify(both));
  assert.equal(both.later, 3, 'with Watch later still holding its three: ' + JSON.stringify(both));

  // A row that actually leaves the queue still takes its pick with it.
  const removed = await press('qPickRemoveBtn');
  console.log('Remove: ' + JSON.stringify({ note: removed, count: await count(), store: await store() }));
  assert.match(removed, /Removed 3 videos from the queue/, 'the Remove chip says what it removed: ' + JSON.stringify(removed));
  assert.equal((await store()).queue, 0, 'the queue is empty: ' + JSON.stringify(await store()));
  assert.equal(await count(), 'Tap videos to pick them.', 'and no pick is left behind: ' + JSON.stringify(await count()));
  assert.equal((await pickedRows()).length, 0, 'no row is still marked picked');
});
