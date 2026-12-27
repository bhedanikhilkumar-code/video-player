// The library lists have length chips (Favourites, Watch later, Recently watched, Playlists)
// that hide rows on their own. The search box never knew about them, so a query whose only
// match sat in a length bucket that was switched off ended at "Nothing matches. Try another
// word." - the word was right and the length filter was the reason, with no way out from that
// screen. In that state a chip now turns the length filters off and the real match shows.
// Round 5556. Round 5665 changed the sentence that sits above the chip: it names the filters now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    // the only "zebra" match is a 25 minute favourite; the learned lengths live on the
    // history rows, whose titles do not contain the word
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('aaaaaaaaaa1', 'Plain queued', 700)],
      favs: [mk('bbbbbbbbb01', 'Zebra long', 1500), mk('bbbbbbbbb02', 'Other short', 200)],
      later: [mk('cccccccccc1', 'Plain later', 900)],
      hist: [mk('bbbbbbbbb01', 'Something else entirely', 1500), mk('bbbbbbbbb02', 'Another one', 200)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const state = () => p.evaluate(() => {
    const b = document.getElementById('libSearchLenOffBtn5556');
    const box = document.getElementById('libSearch');
    const r = b && b.getBoundingClientRect();
    return {
      msg: document.getElementById('libSearchMsg').textContent.trim(),
      q: box.value,
      chipShown: !!(b && b.style.display !== 'none' && !b.hidden && r && r.height > 0),
      chipText: b ? b.textContent.trim() : null,
      lenBtn: (document.getElementById('favLenBtn304') || {}).textContent,
      favs: [...document.querySelectorAll('#favList > li')].map(li => (li.style.display === 'none' ? 'H' : 'V') + ':' + li.textContent.trim().slice(0, 12))
    };
  });

  // with no length filter on, a query that matches nothing shows no chip
  await p.fill('#libSearch', 'zzzznothing');
  await p.waitForTimeout(400);
  let s1 = await state();
  assert.match(s1.msg, /^Nothing matches/, 'the empty search still says so (' + s1.msg + ')');
  assert.equal(s1.chipShown, false, 'no length filter is on, so there is nothing to turn off');

  // turn the Favourites length filter on: the only match is now hidden
  await p.fill('#libSearch', '');
  await p.waitForTimeout(200);
  await p.click('#favLenBtn304');
  await p.waitForTimeout(300);
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(500);
  const dead = await state();
  assert.equal(dead.lenBtn, 'Length: under 10 min', 'the favourites length filter is on (' + dead.lenBtn + ')');
  // Round 5665: the line names the filters now, so it no longer blames a word that does match.
  assert.equal(dead.msg, 'Nothing matches while these filters are on.', 'the box names the filters, not the word (' + dead.msg + ')');
  assert.deepEqual(dead.favs, ['H:Other shortL'], 'and the long favourite is hidden by the filter (' + dead.favs.join(',') + ')');
  assert.equal(dead.chipShown, true, 'the way out is offered');
  assert.equal(dead.chipText, 'Turn off length filters', 'and it says what it does');

  // with an empty box the chip is not offered
  await p.fill('#libSearch', '');
  await p.waitForTimeout(400);
  const empty = await state();
  assert.equal(empty.chipShown, false, 'an empty box shows no chip');

  // tapping it turns the filter off and the real match appears
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(500);
  await p.click('#libSearchLenOffBtn5556');
  await p.waitForTimeout(600);
  const after = await state();
  assert.equal(after.lenBtn, 'Length: All', 'the length filter is off (' + after.lenBtn + ')');
  assert.match(after.msg, /^Showing 1 of \d+ matching rows\. \u00b7 Favourites 1$/, 'the match is counted (' + after.msg + ')');
  assert.ok(after.favs.some(x => x.startsWith('V:Zebra long')), 'and it is on screen (' + after.favs.join(',') + ')');
  assert.equal(after.chipShown, false, 'the chip goes away once the match shows');

  // a match that does show keeps the chip away even with a filter on
  await p.click('#favLenBtn304');
  await p.waitForTimeout(300);
  await p.fill('#libSearch', 'short');
  await p.waitForTimeout(500);
  const stillShown = await state();
  assert.ok(/^Showing /.test(stillShown.msg), 'the short favourite still matches with the filter on (' + stillShown.msg + ')');
  assert.equal(stillShown.chipShown, false, 'no dead end, so no chip');

  assert.deepEqual(errors, []);
  console.log('PASS a length filter dead end offers the way out');
});
