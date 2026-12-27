// Round 9899 (worker 17): the last five name-only elements from the sweep, each checked on its own construction site
// before the attribute went on.
//
// The filter is the same one round 9898 used and the one that makes the sweep trustworthy: an element counts only when
// its text is exactly the seeded name, so an element that carries a label as well as the name cannot pass. Each of the
// five holds the name and nothing else by construction - the search-builder preview row is `customName480(id) || title
// || "Video " + id`, the run sheet's `<strong>` has its time and length in a sibling `<p>`, the ratings and dust rows
// put their buttons in siblings, and the up-next title puts the duration in a sibling span.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const NAME = 'שיר ארוך בעברית';
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    const row = (id) => ({ id, title: NAME });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [row('dQw4w9WgXcQ')], favs: [row('dQw4w9WgXcA')], queue: [row('dQw4w9WgXcB')], later: [row('dQw4w9WgXcC')]
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: NAME, ids: ['dQw4w9WgXcD'] }]));
  }, NAME);
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.waitForTimeout(900);

  const st = await p.evaluate((NAME) => {
    const pick = (sel) => {
      const out = [];
      for (const el of document.querySelectorAll(sel)) {
        if (el.children.length) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (el.textContent.trim() !== NAME) continue;
        out.push({ dir: el.getAttribute('dir'), direction: getComputedStyle(el).direction });
      }
      return out;
    };
    return {
      preview: pick('ul.sb-preview487 > li'),
      sheet: pick('ol#sheetRows strong'),
      rb: pick('ul#rbList span'),
      dust: pick('ul#dustList span'),
      upnext: pick('.uq3-t')
    };
  }, NAME);

  for (const key of ['preview', 'sheet', 'rb', 'dust', 'upnext']) {
    const list = st[key];
    assert.ok(list.length, key + ': an element with the seeded name is on the page');
    for (const el of list) {
      assert.equal(el.direction, 'rtl', key + ' lays the name out right to left, dir=' + el.dir);
    }
  }

  assert.deepEqual(errors, []);
  console.log('PASS the five remaining name-only elements lay a right-to-left title out right to left');
}).catch((e) => { console.error(e); process.exitCode = 1; });
