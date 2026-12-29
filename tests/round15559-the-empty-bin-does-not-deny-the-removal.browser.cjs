// Round w27 (lane w27, library bin): the panel says "Nothing removed lately" in the same breath as "Bin emptied".
//
// Measured on 8aca3d205 (173.9.0) with two rows in the bin - one taken out of Favourites, one out of Watch later:
//
//   open the bin     "Recently removed (2)", two rows, "Empty bin" and "Close"
//   Empty bin        note: "Bin emptied - press Alt+Z to undo."
//                    panel under it: "Nothing removed lately. Videos you take out of Favourites or Watch later wait here
//                                     for 30 days."
//   Undo             both rows are back
//
// Two videos were removed from their lists a minute ago - that is how they reached the bin - and the app has just said
// so in the note on the same screen, so "Nothing removed lately" is a claim the panel cannot make. Round 14687 already
// removed that first sentence when a drop empties the bin; a hand-empty is the same state and is not covered. The
// guard checks the panel's sentence against the note beside it, and that the note's Undo still keeps its promise.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const now = Date.now();
  const lib = { queue: [], favs: [], later: [], hist: [], playlists: [] };
  const bin = [
    { list: 'favs', item: { id: vid('f', 1), title: 'Fav mango', dur: 600 }, at: now - 3600 * 1000 },
    { list: 'later', item: { id: vid('l', 1), title: 'Later zebra', dur: 600 }, at: now - 7200 * 1000 }
  ];
  await p.evaluate(({ lib, bin }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-bin.v1', JSON.stringify(bin));
  }, { lib, bin });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(400);

  const screen = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const panel = document.getElementById('binPanel');
    const hints = Array.from(document.querySelectorAll('#binList .hint')).filter(drawn).map(txt);
    const rows = Array.from(document.querySelectorAll('#binList .bin-row')).filter(drawn).map((r) => txt(r).slice(0, 40));
    const chip = Array.from(document.querySelectorAll('.vp-undo')).filter(drawn)[0];
    let note = '';
    if (chip) {
      let el = chip;
      for (let i = 0; i < 5 && el; i++) {
        el = el.parentElement;
        if (el && /emptied/i.test(el.textContent || '')) { note = txt(el); break; }
      }
    }
    return {
      panelOpen: !!(panel && !panel.hidden),
      emptyBtn: (() => { const b = document.getElementById('binEmpty'); return b ? { hidden: b.hidden, drawn: drawn(b) } : null; })(),
      hint: hints[0] || '',
      hints,
      rows: rows.length,
      rowTitles: rows,
      chip: chip ? (chip.textContent || '').trim() : '',
      note
    };
  });

  // A: the bin holds the two removals and offers Empty bin.
  await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const a = await screen();
  console.log('A the bin: ' + JSON.stringify(a));
  assert.equal(a.panelOpen, true, 'the panel is open: ' + JSON.stringify(a));
  assert.equal(a.rows, 2, 'the two removals are listed: ' + JSON.stringify(a.rowTitles));
  assert.ok(a.emptyBtn && a.emptyBtn.drawn, 'Empty bin is drawn while there is something to empty: ' + JSON.stringify(a.emptyBtn));

  // B: Empty bin. The note says the bin was emptied; the panel may not say nothing was removed lately.
  await p.evaluate(() => { const b = document.getElementById('binEmpty'); if (b) b.click(); });
  let b = null;
  for (let i = 0; i < 14; i++) {
    await p.waitForTimeout(250);
    b = await screen();
    if (/emptied/i.test(b.note)) break;
  }
  console.log('B after Empty bin: ' + JSON.stringify(b));
  assert.match(b.note, /Bin emptied/i, 'the note says the bin was emptied: ' + JSON.stringify(b.note));
  assert.equal(b.rows, 0, 'and the rows are gone: ' + JSON.stringify(b.rowTitles));
  assert.equal(/^Nothing removed lately/.test(b.hint), false,
    'the panel may not say nothing was removed lately while the note beside it says the bin was emptied: '
    + JSON.stringify({ hint: b.hint, note: b.note }));
  assert.match(b.hint, /wait here for \d+ days/i, 'and it still says how rows get here: ' + JSON.stringify(b.hint));

  // C: waiting does not bring the denied sentence back.
  await p.waitForTimeout(2500);
  const c = await screen();
  console.log('C two and a half seconds later: ' + JSON.stringify(c));
  assert.equal(/^Nothing removed lately/.test(c.hint), false, 'the sentence is still not denying the removal: ' + JSON.stringify(c.hint));
  assert.match(c.hint, /wait here for \d+ days/i, 'and the window is still named: ' + JSON.stringify(c.hint));

  // D: the Undo the note offered still puts the rows back.
  const pressed = await p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const chip = Array.from(document.querySelectorAll('.vp-undo')).filter(drawn)[0];
    if (!chip) return 'no chip';
    chip.click();
    return 'clicked';
  });
  assert.equal(pressed, 'clicked', 'the note carries an Undo chip: ' + pressed);
  await p.waitForTimeout(1400);
  const d = await screen();
  console.log('D after Undo: ' + JSON.stringify(d));
  assert.equal(d.rows, 2, 'Undo puts both rows back: ' + JSON.stringify(d.rowTitles));
});
