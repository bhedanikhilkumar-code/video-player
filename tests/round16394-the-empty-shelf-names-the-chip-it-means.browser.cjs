// Round w27 (lane w27, library archive shelf): the empty shelf names the control it means.
//
// Measured on 2480a7ed4 with one Watch later row and an empty archive, the shelf open:
//
//   the shelf drew   "Nothing archived yet. Tap on a Watch later row to park a video here."
//   the source says  "Nothing archived yet. Tap 📥 on a Watch later row to park a video here."
//   the row shows    an archive chip that is a drawn glyph, with no words of its own
//                    (aria-label "Archive - hide from Watch later, keep it saved: Later zebra")
//
// The emoji does not survive into the drawn text, so the sentence told the person to tap nothing in particular on a row
// whose control carries no visible words. The guard holds the sentence to the control's own name, and checks that a
// control by that name is on the row beside it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const lib = { queue: [], favs: [{ id: vid('f', 1), title: 'Fav mango', dur: 600 }], later: [{ id: vid('l', 1), title: 'Later zebra', dur: 600, ts: Date.now() }], hist: [], playlists: [] };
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

  // A: the row carries the control the sentence will name.
  const row = await p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const li = Array.from(document.querySelectorAll('#laterList li.lib-item')).filter(drawn)[0];
    if (!li) return { found: false };
    const b = Array.from(li.querySelectorAll('button')).find((x) => /^Archive\b/i.test(x.getAttribute('aria-label') || ''));
    return { found: !!b, aria: b ? b.getAttribute('aria-label') : '', words: b ? (b.textContent || '').trim() : '' };
  });
  console.log('A the row: ' + JSON.stringify(row));
  assert.equal(row.found, true, 'a Watch later row carries an Archive control: ' + JSON.stringify(row));
  assert.equal(row.words, '', 'and it has no visible words of its own: ' + JSON.stringify(row.words));

  // B: the empty shelf names that control, in words, and carries no glyph that cannot be drawn.
  const open = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('[aria-label]')).find((e) => /archived shelf/i.test(e.getAttribute('aria-label') || ''));
    if (b) { b.click(); return true; }
    return false;
  });
  assert.equal(open, true, 'the shelf has a control that opens it');
  await p.waitForTimeout(900);
  const shelf = await p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const ul = document.getElementById('archList388');
    const txt = ul ? (ul.innerText || ul.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return { txt, open: ul ? !ul.hidden : false, glyphs: (txt.match(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).slice(0, 4) };
  });
  console.log('B the shelf: ' + JSON.stringify(shelf));
  assert.equal(shelf.open, true, 'the shelf is open: ' + JSON.stringify(shelf.open));
  assert.equal(shelf.glyphs.length, 0, 'the sentence carries no glyph it cannot draw: ' + JSON.stringify(shelf.glyphs));
  assert.match(shelf.txt, /Archive/, 'the sentence names the control the row carries: ' + JSON.stringify(shelf.txt));
  assert.equal(/\bTap on a\b/.test(shelf.txt), false,
    'and does not tell the person to tap nothing in particular: ' + JSON.stringify(shelf.txt));
});
