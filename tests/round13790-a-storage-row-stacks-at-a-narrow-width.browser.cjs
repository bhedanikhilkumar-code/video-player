// Round 13790 (w17): a storage row is readable at 320 with larger text, in every language.
//
// Measured on the tip at the current main: the card's row is a two-column grid (cell, button) and the cell's top line is a
// nowrap flex of [name][size + note]. At 320 wide with larger text on, the nowrap note plus the button leave the name a
// column about one character wide, so "Settings" drew S/e/t/t/i/n/g/s one letter per line, and the note - 180 px wide in a
// 163 px cell - painted 13 px under the Clear button, which in Hindi covers the tail of "कुछ जगह नहीं छूटती", the half of
// the sentence that says clearing the entry frees nothing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(1500);
  await p.setViewportSize({ width: 320, height: 900 });

  const measure = () => p.evaluate(() => {
    const card = document.getElementById('storageCard298');
    if (card) card.open = true;
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    document.documentElement.classList.add('big-text');
    const rows = document.getElementById('storageRows298');
    const row = rows && rows.children[0];
    if (!row) return { missing: 'no storage row' };
    row.scrollIntoView({ block: 'center' });
    const name = row.querySelector('.label'), note = row.querySelector('.hint'), btn = row.querySelector('button');
    if (!name || !note || !btn) return { missing: 'name, note or button not painted' };
    const rects = (el) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].map((x) => ({ l: x.left, r: x.right, t: x.top, b: x.bottom })); };
    const nb = name.getBoundingClientRect(), tb = note.getBoundingClientRect(), bb = btn.getBoundingClientRect(), rb = row.getBoundingClientRect();
    const nl = parseFloat(getComputedStyle(name).lineHeight) || parseFloat(getComputedStyle(name).fontSize) || 16;
    const noteRects = rects(note), nameRects = rects(name);
    const hit = noteRects.some((x) => x.r > bb.left + 1 && x.l < bb.right - 1 && x.b > bb.top + 1 && x.t < bb.bottom - 1);
    return {
      lang: document.documentElement.lang || 'en',
      nameText: (name.textContent || '').trim(), noteText: (note.textContent || '').trim(),
      nameW: Math.round(nb.width), nameH: Math.round(nb.height), nameLines: Math.round(nb.height / nl), lineH: nl,
      noteW: Math.round(tb.width), noteRight: Math.round(tb.right),
      paintedNoteRight: noteRects.length ? Math.round(Math.max(...noteRects.map((x) => x.r))) : null,
      paintedNameRight: nameRects.length ? Math.round(Math.max(...nameRects.map((x) => x.r))) : null,
      btnLeft: Math.round(bb.left), btnTop: Math.round(bb.top), rowRight: Math.round(rb.right),
      noteUnderButton: hit,
      pageOver: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    };
  });

  const setLang = async (lang) => {
    await p.evaluate((l) => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.lang = l; pr.bigText = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); }, lang);
    await p.reload();
    await p.waitForTimeout(1600);
  };

  const problems = [];
  const seen = [];
  for (const lang of ['en', 'hi', 'gu']) {
    await setLang(lang);
    const m = await measure();
    seen.push(m);
    if (m.missing) { problems.push(lang + ': ' + m.missing); continue; }
    if (m.lang !== lang) problems.push(lang + ': the page did not switch language (html lang is ' + m.lang + ')');
    // the name: at most two lines for a name of a handful of characters, never one letter per line
    if (m.nameLines > 2) problems.push(lang + ': the name "' + m.nameText + '" is drawn on ' + m.nameLines + ' lines (' + m.nameW + ' x ' + m.nameH + ' px at ' + m.lineH + ' px a line)');
    if (m.nameW < 5 * m.lineH * 0.5) problems.push(lang + ': the name column is ' + m.nameW + ' px wide - narrower than its own text can be read in');
    // the note: painted inside the row, and never under the button
    if (m.noteUnderButton) problems.push(lang + ': the note "' + m.noteText + '" is painted under the button (' + m.paintedNoteRight + ' px against a button starting at ' + m.btnLeft + ')');
    if (m.paintedNoteRight > m.rowRight + 1) problems.push(lang + ': the note paints ' + (m.paintedNoteRight - m.rowRight) + ' px past the row');
    if (m.pageOver) problems.push(lang + ': the page scrolls sideways at 320');
  }
  console.log(JSON.stringify(seen).slice(0, 1400));
  if (problems.length) { console.error('FAIL - a storage row cannot be read at 320 with larger text:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS a storage row at 320 with larger text draws its name on its own line in English, Hindi and Gujarati, and its size-and-note line never paints under the Clear button.');
});
