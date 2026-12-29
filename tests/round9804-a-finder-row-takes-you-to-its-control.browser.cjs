// Round 9804 (worker 5): a finder row that names a control must take you to it.
//
// Measured before this was written: pressing the "Volume full button" row (feat:#lpVol100Btn) at 390x900 scrolled the
// page to where the control had been, while a block above it collapsed by about 5,000px during the jump - the control
// moved from document position 11,377 to 6,393 and the page kept scrolling to 10,876, leaving the control 4,482px above
// the viewport. It was focused, so the app believed it had arrived; the person saw nothing.
//
// This guard presses the feature rows whose control sits deep in the page - the only ones a collapse above them can
// leave off screen; a target near the top cannot be scrolled past - and requires the control the row names to be inside
// the viewport once the scroll has settled, naming the row and its measured position when it is not. It runs at two
// viewports because a block that collapses during a jump depends on width as much as height.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const VIEWPORTS = [[390, 900], [1280, 800]];
  const failures = [];
  const checked = [];

  const openFinder = async () => {
    await p.keyboard.press('Escape');
    await p.waitForTimeout(80);
    await p.keyboard.press('Control+KeyK');
    await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && (d.open === true || d.hasAttribute('open')); }, null, { timeout: 15000 });
    await p.waitForTimeout(200);
  };
  // The app corrects a jump once the layout has stopped moving, so the guard waits for the control itself to stop
  // moving - not for scrollY to stop, because a block collapsing above it moves the control without scrolling.
  const settle = async (sel) => {
    await p.evaluate((s) => new Promise((done) => {
      const el = document.querySelector(s);
      if (!el) return done();
      let last = null, still = 0, frames = 0;
      const tick = () => {
        frames += 1;
        const top = Math.round(el.getBoundingClientRect().top);
        if (last !== null && Math.abs(top - last) < 2) still += 1; else still = 0;
        last = top;
        if (still >= 12 || frames > 180) return done();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), sel);
  };

  // The case this round was measured on, from the state it was measured in: a page at the top, the row found by its own
  // words, Enter. This is the press that left the control 4,482px above the viewport.
  const pressFromTop = async (label) => {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(200);
    await openFinder();
    await p.type('#vpPalIn', label, { delay: 6 });
    await p.waitForTimeout(250);
    const key = await p.evaluate(() => { const a = document.querySelector('#vpPalList .vp-pal-item'); return a ? a.getAttribute('data-key') : null; });
    await p.keyboard.press('Enter');
    // the app waits for the page to stop moving before it takes the control into view (measured: the layout settles at
    // about 2s on this page), so the guard gives it that moment before it reads
    await p.waitForTimeout(2600);
    await settle(key ? key.slice(5) : '#vpPal');
    return key;
  };
  for (const [w, h] of [[390, 900], [1280, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    const key = await pressFromTop('Volume full button');
    assert.equal(key, 'feat:#lpVol100Btn', 'premise: the press found the row it names (' + JSON.stringify(key) + ')');
    const seen = await p.evaluate(() => { const el = document.getElementById('lpVol100Btn'); const r = el.getBoundingClientRect(); return { top: Math.round(r.top), vh: innerHeight }; });
    assert.ok(seen.top >= -2 && seen.top <= seen.vh - 40, 'the row that names the Volume full button takes you to it at ' + w + 'x' + h + ' (its top measured ' + seen.top + ' of ' + seen.vh + ')');
  }

  for (const [w, h] of VIEWPORTS) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(200);
    await openFinder();
    const rows = await p.evaluate(() => Array.from(document.querySelectorAll('#vpPalList .vp-pal-item'))
      .map((r) => ({ label: (r.textContent || '').replace(/☆/g, '').replace(/\s+/g, ' ').trim(), key: r.getAttribute('data-key') || '' }))
      .filter((r) => r.key.indexOf('feat:#') === 0)
      // The row this round was measured on, always in the sample: its control sits in a block that collapses by about
      // 5,000px while the jump is scrolling, which is the case the fix is for.
      .filter((r, _i, all) => { const el = document.querySelector(r.key.slice(5)); if (!el) return false; if (r.key === 'feat:#lpVol100Btn') return true; let top = 0, n = el; while (n) { top += n.offsetTop || 0; n = n.offsetParent; } return top > innerHeight; })
      .slice(0, 9));
    assert.ok(rows.length >= 3, 'premise: the Features group has deep rows to press at ' + w + 'x' + h + ' (' + rows.length + ')');

    for (const row of rows) {
      await openFinder();
      // the rows are the same on every open with an empty query, so the row's own index picks it
      const picked = await p.evaluate((key) => { const a = Array.from(document.querySelectorAll('#vpPalList .vp-pal-item')).find((x) => x.getAttribute('data-key') === key); if (!a) return null; a.click(); return a.getAttribute('data-key'); }, row.key);
      if (picked !== row.key) continue;
      await p.waitForTimeout(1600);
      await settle(row.key.slice(5));
      const seen = await p.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return { missing: true };
        const r = el.getBoundingClientRect();
        // "arrived" is the control's top edge on screen: a card taller than the viewport cannot fit, and the person
        // judges the jump by whether the thing they asked for starts in front of them.
        // Arrived means the control's top edge is on screen, or - for a card taller than the viewport, which can never
        // fit - that it fills the screen it was asked to fill.
        const tall = r.height > innerHeight;
        const inView = (r.top >= -2 && r.top <= innerHeight - 40) || (tall && r.top < 0 && r.bottom > 40);
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), vh: innerHeight, inView };
      }, row.key.slice(5));
      checked.push(row.key);
      if (!seen.inView) failures.push({ viewport: w + 'x' + h, row: row.label, key: row.key, seen });
    }
  }

  assert.ok(checked.length >= 8, 'premise: rows were actually pressed (' + checked.length + ')');
  assert.deepEqual(failures, [], 'every finder row takes you to the control it names (' + failures.length + ' of ' + checked.length + ' did not: ' +
    failures.slice(0, 6).map((f) => f.viewport + ' ' + JSON.stringify(f.row) + ' ' + f.key + ' -> ' + JSON.stringify(f.seen)).join('; ') + ')');
  console.log('ok: ' + checked.length + ' deep feature rows pressed across ' + VIEWPORTS.length + ' viewports, every named control inside the viewport afterwards');
});
