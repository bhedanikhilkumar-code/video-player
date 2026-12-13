// Round 9167: the finder lands on the control it names, after the section it lives in unfolds.
//
// Round 9166 gave the help panel's settings a finder row each. Driving them showed the next fault: the
// row unfolds the section and scrolls in the same turn, so the scroll is measured on the layout from
// before the unfold and the reader is dropped past the control. Measured on that commit, choosing
// "moving background" left the switch showing at 12647 with the page at scrollY 15106.
//
// The fix checks where the control actually is once the layout stops moving, and puts it back in the
// middle if it is not in view. This pin asserts the landing, not that the control exists: the control's
// top is inside the viewport after the scroll settles.
//
// The 2200ms wait below is a measured duration, not a round number: on a long page the smooth scroll
// plus the re-checks that follow it take longer than 1500ms, and a pin that read the landing then would
// report a lost landing that is only a scroll still in flight.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  const cases = [
    ['moving background', 'bgMotionChk'],
    ['larger text', 'a11yBig'],
    ['copy report', 'reportCopy'],
  ];
  for (const [query, control] of cases) {
    await p.keyboard.down('Control');
    await p.keyboard.press('KeyK');
    await p.keyboard.up('Control');
    await p.waitForSelector('#vpPalIn', { timeout: 4000 });
    await p.fill('#vpPalIn', query);
    await p.waitForTimeout(250);
    await p.evaluate(() => {
      const list = document.querySelector('#vpPalList');
      const row = list && list.querySelector('button, [role="option"], li');
      if (row) row.click();
    });
    await p.waitForTimeout(2200);
    const landed = await p.evaluate((id) => {
      const el = document.getElementById(id);
      if (!el) return { found: false };
      const r = el.getBoundingClientRect();
      const h = window.innerHeight || 0;
      return { found: true, top: Math.round(r.top), height: Math.round(r.height), viewport: h, inView: r.height > 0 && r.top >= 0 && r.bottom <= h, scrollY: Math.round(window.scrollY) };
    }, control);
    assert.ok(landed.found, control + ' is still on the page');
    assert.ok(landed.inView, 'choosing "' + query + '" lands with ' + control + ' in view (top ' + landed.top + ', height ' + landed.height + ', viewport ' + landed.viewport + ', scrollY ' + landed.scrollY + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the finder lands on the control it names, after the section unfolds');
}).catch((e) => { console.error(e); process.exitCode = 1; });
