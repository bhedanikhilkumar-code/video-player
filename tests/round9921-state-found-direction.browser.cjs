// Round 9921 (worker 17): two name-only elements the earlier sweeps could not see, because each needs a page state
// the sweep had never painted.
//
// The where-card's result title (.wh-t) only exists after a lookup has run, and the Recent quick row's chip only exists
// when Recently watched holds a video. Both hold the name and nothing else - the chip's own title attribute carries the
// extra words, not its text - so round 9212's rule applies. The tags card's chip beside them reads "name (1)", a name
// with a count in it, and that is the mixed case: the test asserts it stays left to right, so a blanket rtl cannot pass.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const NAME = 'שיר ארוך בעברית';
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'dQw4w9WgXcQ', title: NAME }], favs: [], queue: [], later: []
    }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ dQw4w9WgXcQ: [NAME] }));
  }, NAME);
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.waitForTimeout(700);

  // Run a where-card lookup so its rows exist.
  const ran = await p.evaluate((NAME) => {
    const el = document.getElementById('whIn'), go = document.getElementById('whGo');
    if (!el || !go) return 'no where-card';
    el.value = NAME;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    go.click();
    return 'looked up';
  }, NAME);
  await p.waitForTimeout(800);
  assert.equal(ran, 'looked up', 'the where-card lookup ran');

  const st = await p.evaluate((NAME) => {
    const pick = (sel, exact) => {
      const out = [];
      for (const el of document.querySelectorAll(sel)) {
        if (el.children.length) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const t = el.textContent.trim();
        if (exact ? t !== NAME : !t.includes(NAME)) continue;
        out.push({ text: t.slice(0, 40), dir: el.getAttribute('dir'), direction: getComputedStyle(el).direction });
      }
      return out;
    };
    return {
      recent: pick('#recentRow button', true),
      where: pick('#whereCard .wh-t', true),
      mixedTag: pick('#tgChips button', false)
    };
  }, NAME);

  assert.ok(st.recent.length, 'the Recent row shows a chip with the seeded name');
  for (const el of st.recent) assert.equal(el.direction, 'rtl', 'the Recent chip lays the name out right to left, dir=' + el.dir);
  assert.ok(st.where.length, 'the where-card painted a row with the seeded name');
  for (const el of st.where) assert.equal(el.direction, 'rtl', 'the where-card title lays the name out right to left, dir=' + el.dir);

  assert.ok(st.mixedTag.length, 'the tags card shows a chip with the name and its count');
  for (const el of st.mixedTag) {
    assert.ok(/\(\d+\)$/.test(el.text), 'the tag chip carries a count: ' + el.text);
    assert.equal(el.direction, 'ltr', 'the tag chip stays left to right because it holds a name and a count, dir=' + el.dir);
  }

  assert.deepEqual(errors, []);
  console.log('PASS two name-only elements found in their own states lay out right to left, and the mixed tag chip stays left to right');
}).catch((e) => { console.error(e); process.exitCode = 1; });
