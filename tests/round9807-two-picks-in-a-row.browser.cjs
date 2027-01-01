// Round 9807 (worker 5): the second search in a row.
//
// The last unmeasured thing in the jump seam: what a pick does to the section the previous pick opened, and whether the
// person's place survives two picks. Measured at 390x900 on the tip after round 9806:
//
//   pick "Volume full button" (feat:#lpVol100Btn)  -> focus on it, in view at 412, scrollY 6260
//   pick "Downloader"          (sec:#dl)           -> focus on the section, in view at 164, scrollY 1658; #study261
//                                                     shrinks 2,838 -> 1,366 as the page makes room
//   pick "Volume full button"  again               -> focus on it, in view at 412, scrollY 4788; no section changes
//                                                     height, so #lp stayed open across the detour
//
// So a pick leaves the section it opened open, the next pick lands and takes focus with it, and coming back does not
// rebuild the page. This holds that: each pick in a row leaves focus on what it picked and in view.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const state = () => p.evaluate(() => {
    const a = document.activeElement, r = a ? a.getBoundingClientRect() : null;
    return { active: a ? (a.id || a.tagName.toLowerCase()) : null, top: r ? Math.round(r.top) : null, vh: innerHeight,
      inView: !!r && r.top >= -2 && r.top <= innerHeight - 40 };
  });
  const pick = async (query) => {
    await p.keyboard.press('Control+KeyK');
    await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && (d.open === true || d.hasAttribute('open')); }, null, { timeout: 15000 });
    await p.waitForTimeout(250);
    await p.fill('#vpPalIn', '');
    await p.type('#vpPalIn', query, { delay: 6 });
    await p.waitForTimeout(300);
    const row = await p.evaluate(() => { const r = document.querySelector('#vpPalList .vp-pal-item'); return r ? { key: r.getAttribute('data-key'), text: (r.textContent || '').trim().slice(0, 30) } : null; });
    assert.ok(row && row.key, 'premise: the query "' + query + '" shows a row');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(2800);
    const after = await state();
    assert.ok(after.inView, 'the pick of ' + row.key + ' leaves its target in view (focus is on ' + after.active + ' at ' + after.top + ' of ' + after.vh + ')');
    return { row, after };
  };

  const one = await pick('Volume full button');
  assert.equal(one.after.active, 'lpVol100Btn', 'the first pick takes focus with it (focus is on ' + one.after.active + ')');

  const two = await pick('download');
  assert.notEqual(two.after.active, 'lpVol100Btn', 'the second pick moves focus off the first pick\'s control (focus is still on ' + two.after.active + ')');

  const three = await pick('Volume full button');
  assert.equal(three.after.active, 'lpVol100Btn', 'and coming back takes focus to the control again (focus is on ' + three.after.active + ')');

  console.log('ok: three picks in a row, each left focus on what it picked and in view (' + [one, two, three].map((x) => x.after.active + '@' + x.after.top).join(', ') + ')');
});
