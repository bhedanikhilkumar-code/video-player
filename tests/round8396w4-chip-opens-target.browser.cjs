// Round 8396 (worker 4): a chip in the feature menu has to show the control it names.
//
// Five other entry points in this app already unfold the section they are taking the reader to and then land on it
// (rounds 9167 and 9168: the finder, What's new, the tips card, the watch-time chip). The feature menu did not: it
// let the browser jump to an id inside a collapsed section, so the reader arrived at the right place and could not
// see the thing they had just asked for - a closed row, and a second tap to open it.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);

  // which chips point at something inside a closed section?
  const cases = await p.evaluate(() => {
    const out = [];
    for (const a of document.querySelectorAll('.feat-nav a.feat')) {
      const href = a.getAttribute('href') || '';
      if (!/^#[\w-]+$/.test(href)) continue;
      const t = document.getElementById(href.slice(1));
      if (!t) continue;
      // a target inside the player's own hidden control panel is not reachable yet: the menu scrolls to the player
      // instead of the card, which is the app's deliberate behaviour, so it is not this test's case
      const controls = document.getElementById('controls');
      if (controls && controls.hidden && controls.contains(t)) continue;
      const sec = t.closest('section.sec-collapsed');
      if (sec) out.push({ href, id: sec.id, label: (a.textContent || '').trim().slice(0, 24) });
    }
    return out;
  });
  assert.ok(cases.length > 0, 'no chip points inside a closed section, so this test is not covering the case');

  for (const c of cases) {
    const before = await p.evaluate((id) => document.getElementById(id).classList.contains('sec-collapsed'), c.id);
    assert.equal(before, true, 'the section behind chip "' + c.label + '" was already open before the click');
    await p.evaluate((href) => {
      const a = document.querySelector('.feat-nav a.feat[href="' + href + '"]');
      a.click();
    }, c.href);
    // let the app's own landing settle
    await p.evaluate(() => new Promise((done) => {
      let last = -1, still = 0, start = Date.now();
      (function poll() {
        const y = window.pageYOffset;
        still = (y === last) ? still + 1 : 0; last = y;
        if (still >= 8 || Date.now() - start > 2200) return done();
        requestAnimationFrame(poll);
      })();
    }));
    const after = await p.evaluate((x) => {
      const sec = document.getElementById(x.id);
      const t = document.getElementById(x.href.slice(1));
      const r = t.getBoundingClientRect();
      // is the thing the chip names actually on screen and not hidden behind the sticky strip?
      const bars = Array.prototype.filter.call(document.querySelectorAll('*'), (e) => {
        const cs = getComputedStyle(e);
        if (cs.position !== 'sticky' && cs.position !== 'fixed') return false;
        if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.05) return false;
        if (cs.pointerEvents === 'none') return false;
        const b = e.getBoundingClientRect();
        return b.height > 4 && b.height < innerHeight * 0.45 && b.bottom > 0 && b.top < innerHeight * 0.45;
      }).map((e) => e.getBoundingClientRect().bottom);
      const barBottom = bars.reduce((a, b) => Math.max(a, b), 0);
      return { collapsed: sec.classList.contains('sec-collapsed'), top: Math.round(r.top), height: Math.round(r.height), barBottom: Math.round(barBottom), inView: r.top < innerHeight && r.bottom > 0 };
    }, c);
    assert.equal(after.collapsed, false, 'chip "' + c.label + '" left the section closed, so the reader cannot see what the chip names');
    assert.ok(after.height > 0, 'the target of chip "' + c.label + '" has no height after the jump');
    assert.ok(after.inView, 'the target of chip "' + c.label + '" is not on screen after the jump');
    assert.ok(after.top >= after.barBottom - 2, 'chip "' + c.label + '" landed its target under the sticky strip (top ' + after.top + ', strip bottom ' + after.barBottom + ')');
  }

  console.log('PASS: a feature-menu chip unfolds the section it points at and lands the control below the sticky strip (' + cases.length + ' chips point inside a closed section)');
});
