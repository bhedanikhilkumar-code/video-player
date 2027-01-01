// Round 16720 (lane w27, library queue pick bar): Keep only picked says when there is nothing to remove.
//
// Measured on cb8bffe95 with three rows in the queue and all three picked ("3 picked"):
//
//   "Keep only picked"   "Kept the picked videos and removed 0 - press Alt+Z to undo."
//
// Nothing was removed (every row was picked), and an Undo was offered for a no-op. The bar's own rule is that a chip
// which cannot change anything says so - round 15510 gave the shuffle chip that sentence. The same press with one row
// picked still removes the other two and offers its Undo.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const SENTENCE = 'Nothing to remove - every row is picked, playing or locked.';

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
  const pickedRows = () => p.evaluate(() => document.querySelectorAll('#queueList li.q-picked').length);
  const order = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.title));

  // Everything picked: there is nothing this chip could take away.
  await press('qPickAllBtn');
  console.log('picked: ' + JSON.stringify({ count: await count(), rows: await pickedRows() }));
  assert.equal(await count(), '3 picked', 'all three rows are picked: ' + JSON.stringify(await count()));

  const nothing = await press('qPickKeepBtn292');
  const nothingUndo = await undo();
  console.log('Keep only picked (all picked): ' + JSON.stringify({ note: nothing, undo: nothingUndo, order: await order(), count: await count(), rows: await pickedRows() }));
  assert.equal(nothing, SENTENCE, 'a press that can remove nothing says so: ' + JSON.stringify(nothing));
  assert.equal(nothingUndo, '', 'and offers no Undo for a no-op: ' + JSON.stringify(nothingUndo));
  assert.deepEqual(await order(), ['Alpha clip', 'Beta clip', 'Gamma clip'], 'the queue is untouched: ' + JSON.stringify(await order()));
  assert.equal(await count(), '3 picked', 'the picks stay, since nothing left: ' + JSON.stringify(await count()));
  assert.equal(await pickedRows(), 3, 'and every row keeps its mark');

  // One row picked: the real case still removes the other two and offers its Undo.
  await press('qPickNoneBtn');
  await press('qPickWatchedBtn');
  const real = await press('qPickKeepBtn292');
  const realUndo = await undo();
  console.log('Keep only picked (real): ' + JSON.stringify({ note: real, undo: realUndo, order: await order() }));
  assert.match(real, /^Kept the picked videos and removed 2 - press Alt\+Z to undo\.$/, 'a real removal still says what it removed: ' + JSON.stringify(real));
  assert.match(realUndo, /Undo/, 'and still offers the Undo: ' + JSON.stringify(realUndo));
  assert.equal((await order()).length, 1, 'one row is left: ' + JSON.stringify(await order()));
});
