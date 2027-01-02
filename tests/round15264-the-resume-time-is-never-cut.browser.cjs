// GUARD-BUDGET: 80 s - one boot, the row measured at 320 and 390 px; measured on this box 2026-12-28
// Round 15264 (lane w17): the resume time is never cut off a long row title.
//
// Measured on main at 320 px: a long mixed title split into two lines and the second line read "... h/file-name-here - Re..."
// - the tail's own ellipsis cut the resume time, which is the part a person needs, while the file name kept the room. The
// resume chip is now its own element: the split never measures it and CSS never ellipsizes it.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
const LONG = 'वीडियो-नोट्स Video notes 2026 🎬 example.com∕a∕very∕long∕path∕file-name-here';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  const now = Date.now();
  await p.evaluate(({ long, now }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], qcur: null,
      hist: [{ id: 'dQw4w9WgXcQ', title: long, t: 30, dur: 600, ts: now - 60000 }] }));
  }, { long: LONG, now });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1600);
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(700);

  const read = () => p.evaluate(() => {
    const ul = document.getElementById('histList');
    const li = Array.from(ul.querySelectorAll('li')).find(l => (l.textContent || '').includes('वीडियो-नोट्स'));
    if (!li) return { none: true };
    const when = li.querySelector('.lib-t-when');
    const name = li.querySelector('.lib-t-name');
    const head = li.querySelector('.lib-t-head');
    const wr = when ? when.getBoundingClientRect() : null;
    return {
      whenText: when ? (when.textContent || '').trim() : '',
      when: when ? { w: Math.round(wr.width), right: Math.round(wr.right), sw: when.scrollWidth, cw: when.clientWidth, inside: wr.right <= innerWidth + 1 && wr.left >= -1 } : null,
      nameText: name ? (name.textContent || '').trim() : '',
      headText: head ? (head.textContent || '').trim() : '',
      tailText: (li.querySelector('.lib-t-tail') || {}).textContent || '',
      buttonsOutside: Array.from(li.querySelectorAll('button')).filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).length,
    };
  });

  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await p.waitForTimeout(500);
    const r = await read();
    console.log(width + ' px: ' + JSON.stringify(r));
    assert.ok(!r.none, 'the history row with the long title is not on screen at ' + width + ' px');
    assert.ok(r.when, 'the resume time is not its own element at ' + width + ' px (the row still glues it to the title): ' + JSON.stringify(r.tailText));
    assert.ok(/Resume 0:30/.test(r.whenText), 'the resume chip does not carry the time at ' + width + ' px: ' + JSON.stringify(r.whenText));
    assert.ok(r.when.sw <= r.when.cw + 1, 'the resume time is clipped at ' + width + ' px: ' + JSON.stringify(r.when));
    assert.ok(r.when.inside, 'the resume time sits outside the viewport at ' + width + ' px: ' + JSON.stringify(r.when));
    assert.ok(/वीडियो-नोट्स/.test(r.headText), 'the head line lost the start of the name at ' + width + ' px: ' + JSON.stringify(r.headText));
    assert.ok(/file-name-here/.test(r.nameText), 'the tail line lost the end of the name at ' + width + ' px: ' + JSON.stringify(r.nameText));
    assert.equal(r.buttonsOutside, 0, 'a row button sits outside the viewport at ' + width + ' px');
  }
  console.log('PASS: the resume time is never cut, the name keeps both its ends, and the row stays inside the page.');
});
