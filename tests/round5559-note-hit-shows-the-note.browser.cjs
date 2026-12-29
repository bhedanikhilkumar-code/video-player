// A row can come back from the library search only because its note matched. Nothing in the
// row said so: the title carried no mark and the row looked like a wrong result. While a note
// is the reason, the note now shows under the title with the matched run marked, and rows
// whose title already shows the match keep their single line. Round 5559.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], hist: [],
      favs: [mk('bbbbbbbbb01', 'Alpha clip', 20), mk('bbbbbbbbb02', 'Zebra favourite clip', 25)]
    }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ 'bbbbbbbbb01': 'remember the zebra example', 'bbbbbbbbb02': 'zebra note on a zebra row' }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  // Round 8440: round 8429 gave the library rows content-visibility, so an unpainted row reports its
  // 160px placeholder and two rows read the same height - the note line's extra height was real but
  // unmeasurable until the row painted. Each row is scrolled into view and left to paint before it is
  // measured, the way round 8430 measures a far row.
  const state = () => p.evaluate(async () => {
    const rows = [...document.querySelectorAll('#favList > li')].filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty'));
    for (const li of rows) { li.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 200)); }
    return {
      msg: document.getElementById('libSearchMsg').textContent.trim(),
      notes: rows.map(li => { const n = li.querySelector('.lib-notehit5559'); return n ? { text: n.textContent.trim(), marks: [...n.querySelectorAll('.lshl5558')].map(s => s.textContent), h: Math.round(li.getBoundingClientRect().height) } : null; }),
      titles: rows.map(li => (li.querySelector('.lib-open span span') || {}).textContent),
      rowH: rows.map(li => Math.round(li.getBoundingClientRect().height))
    };
  });
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(400); };

  // notes are not searched until the chip says so, so the row is not there at all
  await type('zebra');
  const off = await state();
  assert.deepEqual(off.titles, ['Zebra favourite clip'], 'only the title match comes back with notes off (' + off.titles.join(' | ') + ')');
  assert.deepEqual(off.notes, [null], 'and no note line is shown');

  // turn notes on: the note-only row comes back, and says why
  await p.click('#libNotesBtn');
  await p.waitForTimeout(400);
  const on = await state();
  assert.equal(on.titles.length, 2, 'both rows come back with notes included (' + on.titles.join(' | ') + ')');
  const noteRow = on.notes[on.titles.indexOf('Alpha clip')];
  assert.ok(noteRow, 'the note-only row carries a note line');
  assert.equal(noteRow.text, 'Note: remember the zebra example', 'the line is the note, labelled (' + noteRow.text + ')');
  assert.deepEqual(noteRow.marks, ['zebra'], 'and the matched run inside it is marked (' + noteRow.marks.join(',') + ')');
  assert.equal(on.notes[on.titles.indexOf('Zebra favourite clip')], null, 'a row whose title already shows the match keeps its single line');
  assert.ok(on.rowH[on.titles.indexOf('Alpha clip')] > on.rowH[on.titles.indexOf('Zebra favourite clip')], 'the note line sits under the row, it does not squeeze the title');

  // the note line's mark hugs the word, like the title's
  const box = await p.evaluate(() => {
    const sp = document.querySelector('#favList .lib-notehit5559 .lshl5558');
    const pr = document.createElement('span'); pr.textContent = sp.textContent;
    pr.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + getComputedStyle(sp).font;
    document.body.appendChild(pr); const need = pr.getBoundingClientRect().width; pr.remove();
    return { w: sp.getBoundingClientRect().width, need };
  });
  assert.ok(Math.abs(box.w - box.need) <= 3, 'the mark in the note is the width of the word (' + Math.round(box.w) + ' vs ' + Math.round(box.need) + ')');

  // clearing the box takes the line away again
  await type('');
  const cleared = await p.evaluate(() => ({
    lines: document.querySelectorAll('#favList .lib-notehit5559').length,
    cls: document.querySelectorAll('#favList .has-notehit5559').length
  }));
  assert.equal(cleared.lines, 0, 'no note line is left behind');
  assert.equal(cleared.cls, 0, 'and no row is left wrapped');

  // the label follows the language
  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.lang = 'hi'; localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);
  await p.click('#libNotesBtn');
  await p.waitForTimeout(300);
  await type('zebra');
  const hindi = await state();
  const hiNote = hindi.notes.find(n => n);
  assert.ok(hiNote, 'the note line is there in Hindi');
  assert.ok(/^नोट:/.test(hiNote.text), 'and it is labelled in Hindi (' + hiNote.text + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a note-only match shows its note with the marked run');
});
