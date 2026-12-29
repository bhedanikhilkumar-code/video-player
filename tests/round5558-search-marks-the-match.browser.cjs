// The library search filtered rows but never marked what matched, so a row that came back
// from a search looked like every other row and the only way to see why it was there was to
// read it again. The run the query matched is now marked inside the row's own title, using a
// background tint so nothing moves. Round 5558.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('aaaaaaaaaa1', 'Alpha queued', 10)],
      favs: [mk('bbbbbbbbb01', 'Zebra favourite clip', 20), mk('bbbbbbbbb02', 'Zebra favourite thing', 25), mk('bbbbbbbbb03', 'ज़ेब्रा वाला वीडियो', 27),
             mk('bbbbbbbbb04', 'Zebra one two three four five six seven eight nine ten eleven twelve thirteen', 28)],
      later: [mk('cccccccccc1', 'Other later', 30)],
      hist: []
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  // Round 8441: round 8429's content-visibility makes an unpainted row report its 160px placeholder,
  // so "a row keeps its height when the mark appears" was comparing two placeholders and could not
  // fail. Each row is scrolled into view and left to paint before it is measured, the way round 8430
  // measures a far row.
  const rows = () => p.evaluate(async () => {
    const out = [];
    const lis = [...document.querySelectorAll('#favList > li')].filter((li) => !li.querySelector('.lib-empty') && li.style.display !== 'none');
    for (const li of lis) { li.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 150)); }
    lis.forEach(li => {
      const t = li.querySelector('.lib-open span span');
      out.push({
        titleH: Math.round(t.getBoundingClientRect().height),
        liW: Math.round(li.getBoundingClientRect().width),
        text: t.textContent,
        marks: [...t.querySelectorAll('.lshl5558')].map(s => s.textContent),
        bg: t.querySelector('.lshl5558') ? getComputedStyle(t.querySelector('.lshl5558')).backgroundColor : null,
        h: Math.round(li.getBoundingClientRect().height),
        markW: t.querySelector('.lshl5558') ? Math.round(t.querySelector('.lshl5558').getBoundingClientRect().width) : null,
        needW: (() => { const sp = t.querySelector('.lshl5558'); if (!sp) return null; const pr = document.createElement('span'); pr.textContent = sp.textContent; pr.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + getComputedStyle(sp).font; document.body.appendChild(pr); const w = pr.getBoundingClientRect().width; pr.remove(); return Math.round(w); })(),
        w: Math.round(li.getBoundingClientRect().width)
      });
    });
    return out;
  });
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(400); };

  // the row heights with no search at all
  const before = await rows();
  assert.equal(before.length, 4, 'all four favourites show before a search');
  const heights = before.map(r => r.h);

  // 1. a plain word marks exactly that run, keeping the row's text whole
  await type('zebra');
  const plain = await rows();
  const clipRow = plain.find(r => r.text === 'Zebra favourite clip');
  assert.ok(clipRow, 'the matching row is still there (' + plain.map(r => r.text).join(' | ') + ')');
  assert.deepEqual(clipRow.marks, ['Zebra'], 'the word is marked, in the row\'s own case (' + clipRow.marks.join(',') + ')');
  assert.notEqual(clipRow.bg, 'rgba(0, 0, 0, 0)', 'and the mark is painted, not just a span (' + clipRow.bg + ')');
  assert.equal(clipRow.text, 'Zebra favourite clip', 'the title reads exactly as before, nothing lost or doubled');

  // 2. no layout shift: same height and width with the mark on
  assert.deepEqual(plain.map(r => r.h), heights.filter((h, i) => true).slice(0, plain.length), 'a row keeps its height when the mark appears (' + plain.map(r => r.h).join(',') + ')');

  // 2b. the tint hugs the word: the mark's box is the word's own width, not the row's
  assert.ok(Math.abs(clipRow.markW - clipRow.needW) <= 3, 'the mark is as wide as the word it marks (' + clipRow.markW + ' vs ' + clipRow.needW + ')');
  assert.ok(clipRow.markW < clipRow.liW / 2, 'and nowhere near the width of the row (' + clipRow.markW + ' of ' + clipRow.liW + ')');

  // 2c. a title that wraps to two lines keeps its two-line clamp with the mark on
  const longRow = plain.find(r => r.text.indexOf('Zebra one two') === 0);
  const longBefore = before.find(r => r.text.indexOf('Zebra one two') === 0);
  assert.ok(longRow && longBefore, 'the long title is on screen before and during the search');
  assert.equal(longRow.titleH, longBefore.titleH, 'the mark does not add a line to a clamped title (' + longRow.titleH + ' vs ' + longBefore.titleH + ')');
  assert.deepEqual(plain.map(r => r.h), before.filter(r => plain.some(x => x.text === r.text)).map(r => r.h), 'no row grows when the marks appear');

  // 3. a capitalised query still marks the row's own casing
  await type('ZEBRA');
  const upper = await rows();
  assert.deepEqual(upper.find(r => r.text === 'Zebra favourite clip').marks, ['Zebra'], 'a capitalised query marks the row as it is written');

  // 4. the leave-out word is not marked
  await type('zebra -clip');
  const minus = await rows();
  const thingRow = minus.find(r => r.text === 'Zebra favourite thing');
  assert.ok(thingRow, 'the row without "clip" is the one left (' + minus.map(r => r.text).join(' | ') + ')');
  assert.deepEqual(thingRow.marks, ['Zebra'], 'only the wanted word is marked (' + thingRow.marks.join(',') + ')');

  // 5. a quoted phrase marks the whole phrase
  await type('"zebra favourite"');
  const phrase = await rows();
  assert.deepEqual(phrase.find(r => r.text === 'Zebra favourite clip').marks, ['Zebra favourite'], 'the phrase is marked as one run (' + phrase.find(r => r.text === 'Zebra favourite clip').marks.join(',') + ')');

  // 6. an operator-only query has nothing to mark
  await type('is:fav');
  const ops = await rows();
  assert.ok(ops.length >= 3, 'the operator still filters rows (' + ops.length + ')');
  assert.deepEqual(ops.flatMap(r => r.marks), [], 'and marks nothing, because no word was typed');

  // 7. non-Latin titles are marked too
  await type('ज़ेब्रा');
  const hindi = await rows();
  const hiRow = hindi.find(r => r.text.indexOf('ज़ेब्रा') === 0);
  assert.ok(hiRow, 'the Hindi title is still there (' + hindi.map(r => r.text).join(' | ') + ')');
  assert.deepEqual(hiRow.marks, ['ज़ेब्रा'], 'and its matched run is marked (' + hiRow.marks.join(',') + ')');

  // 8. typing on leaves one mark, not one per keystroke
  await type('');
  await type('z');
  await type('ze');
  await type('zeb');
  const typed = await rows();
  assert.deepEqual(typed.find(r => r.text === 'Zebra favourite clip').marks, ['Zeb'], 'one mark per match, however many keystrokes (' + typed.find(r => r.text === 'Zebra favourite clip').marks.join(',') + ')');

  // 9. clearing the box leaves no mark and the titles whole
  await type('');
  const cleared = await p.evaluate(() => ({
    marks: document.querySelectorAll('#favList .lshl5558').length,
    titles: [...document.querySelectorAll('#favList .lib-open span span')].map(t => t.textContent)
  }));
  assert.equal(cleared.marks, 0, 'no mark is left behind');
  assert.ok(cleared.titles.includes('Zebra favourite clip') && cleared.titles.includes('Zebra favourite thing'), 'and every title is whole (' + cleared.titles.join(' | ') + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the search marks the run it matched in each row');
});
