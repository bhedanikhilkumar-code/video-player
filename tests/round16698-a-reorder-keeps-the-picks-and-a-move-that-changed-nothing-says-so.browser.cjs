// Round 16700 (lane w27, library queue pick bar): a reorder keeps the picks, and a move that changed nothing says so.
//
// Measured on a06fe0eeb with three rows in the queue, Alpha watched and Beta + Gamma picked ("2 picked"):
//
//   "Move to end"   the note said "Moved 2 videos to the end of the queue." and the order did not change at all
//                   (Beta and Gamma were already the last two) - and the picks were gone: the line read
//                   "Tap videos to pick them." and no row kept its mark
//   "Move to top"   "Moved to the top of the queue." and the same: the picks were dropped
//
// Watch later on this bar keeps the picks now (round 16684) and a reorder removes nothing, so both reorder chips keep
// them too. A reorder that leaves the order exactly as it was says "Already at the start." / "Already at the end."
// instead of claiming a move.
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
      favs: [], later: [], hist: [{ id: 'aaaaaaaaaaa', done: true, title: 'Alpha clip' }], playlists: [],
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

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
  const count = () => p.evaluate(() => {
    const el = document.getElementById('qPickCount');
    return el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  const pickedRows = () => p.evaluate(() => document.querySelectorAll('#queueList li.q-picked').length);
  const order = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.title));

  // Two rows picked: Beta and Gamma (Alpha is watched).
  await press('qPickWatchedBtn'); // picks Alpha, so the unwatched two are picked next
  const watchedNote = await press('qPickUnwatchedBtn');
  console.log('pick the unwatched two: ' + JSON.stringify({ note: watchedNote, count: await count(), rows: await pickedRows() }));
  assert.equal(await count(), '2 picked', 'two rows are picked: ' + JSON.stringify(await count()));
  assert.equal(await pickedRows(), 2, 'and two rows show the picked mark');

  // Already the last two: the move changes nothing, and the note must not claim one.
  const endNoMove = await press('qPickEndBtn');
  console.log('Move to end (already last): ' + JSON.stringify({ note: endNoMove, order: await order(), count: await count(), rows: await pickedRows() }));
  assert.equal(endNoMove, 'Already at the end.', 'a move that changes nothing says the rows are already at the end: ' + JSON.stringify(endNoMove));
  assert.deepEqual(await order(), ['Alpha clip', 'Beta clip', 'Gamma clip'], 'and the order is untouched: ' + JSON.stringify(await order()));
  assert.equal(await count(), '2 picked', 'the picks are still there: ' + JSON.stringify(await count()));
  assert.equal(await pickedRows(), 2, 'and the rows still show their mark');

  // A real move: the two picked rows go to the top, and the picks stay.
  const top = await press('qPickTopBtn');
  console.log('Move to top: ' + JSON.stringify({ note: top, order: await order(), count: await count(), rows: await pickedRows() }));
  assert.match(top, /Moved to the top of the queue/, 'a real move says what it did: ' + JSON.stringify(top));
  assert.deepEqual(await order(), ['Beta clip', 'Gamma clip', 'Alpha clip'], 'and the picked rows are first: ' + JSON.stringify(await order()));
  assert.equal(await count(), '2 picked', 'the picks survive the reorder: ' + JSON.stringify(await count()));
  assert.equal(await pickedRows(), 2, 'and the rows keep their mark');

  // Now they are already first: the second press must say so, not claim another move.
  const topNoMove = await press('qPickTopBtn');
  console.log('Move to top (already first): ' + JSON.stringify({ note: topNoMove, order: await order(), count: await count() }));
  assert.equal(topNoMove, 'Already at the start.', 'a move that changes nothing says the rows are already at the start: ' + JSON.stringify(topNoMove));
  assert.deepEqual(await order(), ['Beta clip', 'Gamma clip', 'Alpha clip'], 'and the order is still the one the real move made: ' + JSON.stringify(await order()));
  assert.equal(await count(), '2 picked', 'with the picks still there: ' + JSON.stringify(await count()));
});
