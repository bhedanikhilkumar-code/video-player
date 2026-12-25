// Round 11202 (w16): round 11100 made a repeated note speak again by clearing the line and putting the words back a
// frame later. When that note carries an Undo chip, the cleared frame holds the chip alone, and that is announced as
// "Undo (Alt+Z)" before the sentence - a screen reader hears a button label as an answer. Measured on two favourite
// rows with the same name, so the second note repeats the first word for word.
//
// The test requires every announcing write to carry the sentence: one press, one write, and no write that is only the
// chip. The repeat must still be announced - that is 11100's guarantee, and this test keeps it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    // two favourites with the same name: the second removal raises the same sentence as the first
    const favs = [{ id: 'RgKAFK5djSk', title: 'Same name' }, { id: 'fJ9rUzIMcZQ', title: 'Same name' }];
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs, queue: [], later: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { document.querySelectorAll('section.sec-collapsed .sec-toggle').forEach(b => b.click()); });
  await p.waitForTimeout(800);

  await p.evaluate(() => {
    window.__w = [];
    for (const e of document.querySelectorAll('[aria-live]')) {
      const live = e.getAttribute('aria-live');
      if (!live || live === 'off') continue;
      let last = (e.textContent || '').trim();
      new MutationObserver(() => {
        const now = (e.textContent || '').trim();
        if (now && now !== last && (e.getAttribute('aria-live') || 'off') !== 'off') window.__w.push({ id: e.id || e.tagName, now: now.slice(0, 60) });
        last = now;
      }).observe(e, { childList: true, subtree: true, characterData: true });
    }
  });

  const press = () => p.evaluate(() => {
    const l = document.getElementById('favList');
    const row = l && l.children[0];
    const b = row && [...row.querySelectorAll('button')].find(x => /^Remove:/i.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return b.getAttribute('aria-label');
  });

  const first = await press();
  assert.match(String(first), /^Remove: Same name/, 'the first row is removed: ' + JSON.stringify(first));
  await p.waitForTimeout(800);
  const w1 = await p.evaluate(() => window.__w.slice());
  assert.equal(w1.length, 1, 'the first removal speaks once: ' + JSON.stringify(w1));
  assert.match(w1[0].now, /Removed from favourites/, 'and says the sentence: ' + JSON.stringify(w1[0]));

  await p.evaluate(() => { window.__w = []; });
  const second = await press();
  assert.match(String(second), /^Remove: Same name/, 'the second row is removed: ' + JSON.stringify(second));
  await p.waitForTimeout(900);
  const w2 = await p.evaluate(() => window.__w.slice());
  assert.ok(w2.length >= 1, 'the repeated note is still announced: ' + JSON.stringify(w2));
  w2.forEach((w) => assert.match(w.now, /Removed from favourites/, 'no write may be the bare chip: ' + JSON.stringify(w)));

  console.log('PASS first=' + JSON.stringify(w1) + ' second=' + JSON.stringify(w2));
}).catch((e) => { console.error('FAIL ' + (e && e.message)); process.exitCode = 1; });
