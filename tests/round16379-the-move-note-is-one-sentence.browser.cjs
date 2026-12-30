// Round w27 (lane w27, library select panel): the move note is one sentence, not a full stop and a dash.
//
// Measured on 696733f77 with Watch later at 50 and four favourites ticked in the select panel:
//
//   Move to the other list   later stays 50, favs stay 4
//                            note: "Nothing was moved. - 4 stayed - Watch later is full at 50."
//
// The counts are right and the line reads as a typo: a full stop, a dash, then the same dash again. The guard holds the
// note to one separator and to the counts it carries, and checks the plain cases beside it - a move that worked, and a
// move with nothing left over.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const favs = [
    { id: vid('f', 1), title: 'Alpha one', dur: 600 },
    { id: vid('f', 2), title: 'Bravo two', dur: 600 },
    { id: vid('f', 3), title: 'Charlie three', dur: 600 },
    { id: vid('f', 4), title: 'Delta four', dur: 600 }
  ];
  const seed = async (laterLen) => {
    await p.evaluate(({ laterLen, favs }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      const later = [];
      for (let i = 0; i < laterLen; i++) later.push({ id: ('l' + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Later ' + i, dur: 600, ts: Date.now() });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later, hist: [], playlists: [] }));
    }, { laterLen, favs });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const b = document.getElementById('selBtn'); if (b && document.getElementById('selPanel').hidden) b.click(); });
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.getElementById('selAll'); if (b) b.click(); });
    await p.waitForTimeout(500);
  };
  const state = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const notes = Array.from(document.querySelectorAll('.toast,[role=status]')).filter(drawn).map(txt)
      .filter((t) => /moved|stayed|Watch later is full/i.test(t)
        && !/^No video in Watch later|^Saved on this device|^Recovery waits|^Nothing fits|^Add videos to the queue/i.test(t));
    const lib = (() => { try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { favs: (l.favs || []).length, later: (l.later || []).length }; } catch (e) { return null; } })();
    return { notes, lib, info: txt(document.getElementById('selInfo')) };
  });
  const move = async () => {
    await p.evaluate(() => { const b = document.getElementById('selMove'); if (b) b.click(); });
    let seen = null;
    for (let i = 0; i < 40; i++) {
      await p.waitForTimeout(250);
      const s = await state();
      if (s.notes.length) { seen = s; break; }
    }
    return seen || (await state());
  };

  // A: Watch later is full - nothing moved, four stayed. One separator, and the counts are the state.
  await seed(50);
  const a = await move();
  console.log('A Watch later full: ' + JSON.stringify(a));
  const noteA = a.notes.join(' | ');
  assert.equal(a.lib.later, 50, 'Watch later is still full: ' + JSON.stringify(a.lib));
  assert.equal(a.lib.favs, 4, 'and the four are still in Favourites: ' + JSON.stringify(a.lib));
  assert.match(noteA, /4 stayed/i, 'the note counts the four that stayed: ' + JSON.stringify(noteA));
  assert.equal(/\.\s*-/.test(noteA), false,
    'the note does not put a full stop in front of its own dash: ' + JSON.stringify(noteA));

  // B: three fit - the note says how many moved and how many stayed, with the same single separator.
  await seed(47);
  const b = await move();
  console.log('B three fit: ' + JSON.stringify(b));
  const noteB = b.notes.join(' | ');
  assert.equal(b.lib.later, 50, 'three went into Watch later: ' + JSON.stringify(b.lib));
  assert.equal(b.lib.favs, 1, 'and one stayed in Favourites: ' + JSON.stringify(b.lib));
  assert.match(noteB, /Moved 3/i, 'the note counts the three that moved: ' + JSON.stringify(noteB));
  assert.match(noteB, /1 stayed/i, 'and the one that stayed: ' + JSON.stringify(noteB));
  assert.equal(/\.\s*-/.test(noteB), false,
    'with one separator too: ' + JSON.stringify(noteB));

  // C: everything fits - no stayed clause at all.
  await seed(0);
  const c = await move();
  console.log('C all four fit: ' + JSON.stringify(c));
  const noteC = c.notes.join(' | ');
  assert.equal(c.lib.later, 4, 'all four moved: ' + JSON.stringify(c.lib));
  assert.match(noteC, /Moved 4/i, 'the note counts them: ' + JSON.stringify(noteC));
  assert.equal(/stayed/i.test(noteC), false, 'and says nothing about staying: ' + JSON.stringify(noteC));
  console.log('PASS the-move-note-is-one-sentence: the stayed clause joins the note with one separator - "Nothing was moved - 4 stayed - Watch later is full at 50." - and a move with nothing left over is unchanged');
});
