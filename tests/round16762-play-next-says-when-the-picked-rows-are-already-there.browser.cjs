// Round 16780 (lane w27, library queue pick bar): Play next says when the picked rows are already there.
//
// Measured on 2502b1e29 with a queue of Alpha, Beta, Gamma, Alpha picked and nothing playing:
//
//   "Play next"   "Nothing playing from the queue - moved 1 video to the top - press Alt+Z to undo."
//
// The picked row was already first, the order did not change, and the note offered an Undo for a no-op. Pressing it
// again said the same thing. Its two sibling reorder chips say "Already at the start." / "Already at the end." in that
// state (round 16698); Play next says it too now, and a real move still names what it did.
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
      later: [], favs: [], hist: [{ id: 'bbbbbbbbbbb', done: true, title: 'Beta clip' }], playlists: [],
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
  const undo = () => p.evaluate(() => {
    const host = document.getElementById('vpToast');
    if (!host) return '';
    const u = host.querySelector('.vp-undo:not(.vp-offer)');
    return u ? (u.innerText || u.textContent || '').replace(/\s+/g, ' ').trim() : '';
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
  const order = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.title));

  // Beta is the watched row, so "Pick watched" picks exactly it - it sits second, so a real move happens.
  await press('qPickWatchedBtn');
  console.log('picked: ' + JSON.stringify({ count: await count(), order: await order() }));
  assert.equal(await count(), '1 picked', 'one row is picked: ' + JSON.stringify(await count()));

  const real = await press('qPickNextBtn');
  const realUndo = await undo();
  console.log('Play next (real move): ' + JSON.stringify({ note: real, undo: realUndo, order: await order() }));
  assert.match(real, /moved 1 video to the top|plays next/i, 'a real move says what it did: ' + JSON.stringify(real));
  assert.deepEqual(await order(), ['Beta clip', 'Alpha clip', 'Gamma clip'], 'the picked row is at the top: ' + JSON.stringify(await order()));
  assert.match(realUndo, /Undo/, 'and it offers its Undo: ' + JSON.stringify(realUndo));
  assert.equal(await count(), '1 picked', 'the pick stays after the move: ' + JSON.stringify(await count()));

  // Pressed again, the same row is already first: the note must not claim another move.
  const noMove = await press('qPickNextBtn');
  const noMoveUndo = await undo();
  console.log('Play next (already first): ' + JSON.stringify({ note: noMove, undo: noMoveUndo, order: await order(), count: await count() }));
  assert.equal(noMove, 'Already at the start.', 'a press that changes nothing says the rows are already there: ' + JSON.stringify(noMove));
  assert.equal(noMoveUndo, '', 'and offers no Undo for a no-op: ' + JSON.stringify(noMoveUndo));
  assert.deepEqual(await order(), ['Beta clip', 'Alpha clip', 'Gamma clip'], 'the order is untouched: ' + JSON.stringify(await order()));
  assert.equal(await count(), '1 picked', 'and the pick is still there: ' + JSON.stringify(await count()));
});
