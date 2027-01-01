// Round 16460 (lane w27, library search): the word in the box drives the offer and the rows Show them drew.
//
// Measured on 3c8404af3 with a history of 60 videos (20 drawn, 40 set aside), "yydrawn" on a drawn row and "zzheld" only
// on row 55:
//
//   first word                     "Showing 1 of 20 videos - History 1"
//   second word, typed straight on  "Nothing matches. Try another word." and no note, though row 55 is in the store
//   Show them, then a word that matches nothing
//                                  "Nothing matches. Try another word." with row 55 still on screen
//
// Both sentences are about a row the store still holds. This guard pins the offer following the word, the drawn set
// following the word, and the three things that were already right (the box keeps its word, a second press has nothing
// to press, and no row is drawn twice).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const hist = [];
  for (let i = 1; i <= 60; i++) hist.push({ id: vid('h', i), title: 'Clip ' + String(i).padStart(2, '0') + (i === 3 ? ' yydrawn' : '') + (i === 55 ? ' zzheld' : ''), dur: 600 });
  const lib = { queue: [], favs: [], later: [], hist, playlists: [] };
  await p.evaluate(({ lib }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { lib });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(500);

  const st = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const rows = [];
    document.querySelectorAll('#histList li.lib-item').forEach((li) => { if (drawn(li)) rows.push(txt(li).slice(0, 40)); });
    return {
      q: (document.getElementById('libSearch') || {}).value || '',
      msg: txt(document.getElementById('libSearchMsg')),
      note: txt(document.querySelector('#histList .hist-held-note')),
      chip: txt(document.querySelector('.hist-held-show')),
      rows,
      heldRows: rows.filter((r) => /zzheld/.test(r)).length,
    };
  });
  const type = async (w) => {
    await p.evaluate((v) => { const b = document.getElementById('libSearch'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); }, w);
    await p.waitForTimeout(1700);
  };

  // A: a word that matches a drawn row.
  await type('yydrawn');
  const A = await st();
  console.log('A first word: ' + JSON.stringify(A));
  assert.match(A.msg, /^Showing 1 of 20 videos/, 'the first word is counted over the drawn rows: ' + JSON.stringify(A.msg));

  // B: straight on to a word only the set-aside rows match.
  await type('zzheld');
  const B = await st();
  console.log('B second word: ' + JSON.stringify(B));
  assert.equal(/^Nothing matches\./.test(B.msg), false, 'the summary does not deny the row the store still holds: ' + JSON.stringify(B.msg));
  assert.match(B.note, /1 older entry matches this word/, 'the note counts the set-aside row the second word matches: ' + JSON.stringify(B.note));
  assert.equal(B.chip, 'Show them', 'and the chip is there to draw it: ' + JSON.stringify(B.chip));

  // C: the note goes when the word stops matching the set-aside rows.
  await type('yydrawn');
  const C = await st();
  console.log('C back to the first word: ' + JSON.stringify(C));
  assert.equal(C.note, '', 'the note for the previous word is not left on screen: ' + JSON.stringify(C.note));

  // D: Show them draws the row once, the box keeps its word, and a second press has nothing to press.
  await type('zzheld');
  const pressed = await p.evaluate(() => { const c = document.querySelector('.hist-held-show'); if (!c) return false; c.click(); return true; });
  assert.equal(pressed, true, 'the chip is there to press for the second word');
  await p.waitForTimeout(1600);
  const D = await st();
  console.log('D after Show them: ' + JSON.stringify(D));
  assert.equal(D.q, 'zzheld', 'the box keeps the word it was typed for: ' + JSON.stringify(D.q));
  assert.equal(D.heldRows, 1, 'the set-aside row is drawn once: ' + JSON.stringify(D.rows));
  const pressedAgain = await p.evaluate(() => { const c = document.querySelector('.hist-held-show'); if (!c) return false; c.click(); return true; });
  await p.waitForTimeout(1200);
  const E = await st();
  assert.equal(pressedAgain, false, 'a second press has nothing to press');
  assert.equal(E.heldRows, 1, 'and nothing is drawn twice: ' + JSON.stringify(E.rows));

  // F: a new word leaves no drawn row behind.
  await type('qwerty');
  const F = await st();
  console.log('F a word that matches nothing: ' + JSON.stringify(F));
  assert.match(F.msg, /^Nothing matches\./, 'the line says the word matches nothing: ' + JSON.stringify(F.msg));
  assert.equal(F.rows.length, 0, 'and no row is left on screen under it: ' + JSON.stringify(F.rows));
});
