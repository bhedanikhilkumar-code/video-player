// Round 9898 (worker 17): three more name-only elements laid a right-to-left title out left to right.
//
// Round 9897 fixed the day plan's title and left the rest of the sweep's list in the lane note. These are the three of
// that list whose element carries the title and nothing else, so round 9212's rule applies to them directly: .lg-t (a
// list row's title), .due-t (a reminder's title) and .pk-t (a peak list row's title). Each is a div whose textContent
// is the name, and each computed ltr with no dir, so a Hebrew or Arabic title was a left-to-right paragraph.
//
// The other five from that sweep stay as they are for now: li in the search-builder preview, strong in a shortcut
// sheet row, and two spans in the row-button list and one in the dust list, each of which needs a look at what else it
// carries before the attribute is right.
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
        out.push({ sel, dir: el.getAttribute('dir'), direction: getComputedStyle(el).direction });
      }
      return out;
    };
    return {
      lg: pick('.lg-t'), due: pick('.due-t'), pk: pick('.pk-t'), dp: pick('#dpTitle')
    };
  }, NAME);

  for (const key of ['lg', 'due', 'pk', 'dp']) {
    const list = st[key];
    assert.ok(list.length, key + ': the element with the seeded name is on the page');
    for (const el of list) {
      assert.equal(el.direction, 'rtl', key + ' (' + el.sel + ') lays the name out right to left, dir=' + el.dir);
    }
  }

  assert.deepEqual(errors, []);
  console.log('PASS four name-only elements lay a right-to-left title out right to left');
}).catch((e) => { console.error(e); process.exitCode = 1; });
