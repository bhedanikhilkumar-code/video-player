// A two-word search can be answered by two different fields: "alpha zebra" where the title
// holds "Alpha" and the note holds "zebra". The note line was skipped whenever the title
// showed ANY of the words, so the row never said where "zebra" matched and read like a wrong
// answer. The note line now shows while the note explains a word the title does not, and a
// title that explains the whole search keeps its single line. Round 5617.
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
  await p.click('#libNotesBtn');
  await p.waitForTimeout(400);

  const state = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#favList > li')].filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty'));
    return {
      titles: rows.map(li => (li.querySelector('.lib-open span span') || {}).textContent),
      titleMarks: rows.map(li => { const t = li.querySelector('.lib-open span span'); return t ? [...t.querySelectorAll('.lshl5558')].map(s => s.textContent) : []; }),
      notes: rows.map(li => { const n = li.querySelector('.lib-notehit5559'); return n ? { text: n.textContent.trim(), marks: [...n.querySelectorAll('.lshl5558')].map(s => s.textContent) } : null; })
    };
  });
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(400); };

  // the split match: the title answers "alpha", only the note answers "zebra"
  await type('alpha zebra');
  const split = await state();
  assert.deepEqual(split.titles, ['Alpha clip'], 'the split match comes back (' + split.titles.join(' | ') + ')');
  assert.deepEqual(split.titleMarks, [['Alpha']], 'the title marks the word it holds (' + JSON.stringify(split.titleMarks) + ')');
  assert.ok(split.notes[0], 'the note explains the word the title does not hold');
  assert.equal(split.notes[0].text, 'Note: remember the zebra example', 'the line is the note, labelled (' + split.notes[0].text + ')');
  assert.deepEqual(split.notes[0].marks, ['zebra'], 'and only the word the note holds is marked (' + split.notes[0].marks.join(',') + ')');
  if (process.env.VP_NOTE_SPLIT_SHOT) await p.locator('#favList > li').filter({ has: p.locator('.lib-notehit5559') }).first().screenshot({ path: process.env.VP_NOTE_SPLIT_SHOT });

  // a title that answers the whole search keeps its single line
  await type('alpha clip');
  const whole = await state();
  assert.deepEqual(whole.titleMarks, [['Alpha', 'clip']], 'both words are marked in the title (' + JSON.stringify(whole.titleMarks) + ')');
  assert.equal(whole.notes[0], null, 'no note line when the title already explains the search');

  // the note alone still explains a note-only match, as before
  await type('zebra example');
  const noteOnly = await state();
  assert.deepEqual(noteOnly.titles, ['Alpha clip'], 'the note-only row comes back (' + noteOnly.titles.join(' | ') + ')');
  assert.deepEqual(noteOnly.notes[0].marks, ['zebra', 'example'], 'both note words are marked (' + noteOnly.notes[0].marks.join(',') + ')');

  // clearing the box takes the line away again
  await type('');
  const cleared = await p.evaluate(() => ({
    lines: document.querySelectorAll('#favList .lib-notehit5559').length,
    cls: document.querySelectorAll('#favList .has-notehit5559').length
  }));
  assert.equal(cleared.lines, 0, 'no note line is left behind');
  assert.equal(cleared.cls, 0, 'and no row is left wrapped');

  assert.deepEqual(errors, []);
  console.log('PASS a note explains the search words the title does not hold');
});
