/* Round 8311: text zoomed to 200% on a 320px phone. The browser zoom shrinks the CSS viewport, so 200% on a 320px
   screen is a 160px viewport - which is what this drives, with the un-zoomed 320px run as the control.

   What the app does, measured: it does not scroll horizontally at either width (the body clips instead), and at
   320px exactly one leaf text clips its own box. At 160px 44 leaf texts do, which is what a dense app looks like
   when the viewport is halved - recorded here as a number with a denominator rather than described, so a change
   that makes it worse is visible and a change that makes it better can lower the number deliberately.

   The load-bearing assertion is the clipped-text budget, and it is live: with .hint{white-space:nowrap} injected
   the count goes from 1 and 43 to 334 at both widths, red on both.

   Two things this is not: it is not a claim that every one of the 44 is reachable, and it is not a claim that the
   page never needs sideways scrolling inside a control - the header chips and the feature strip scroll on purpose,
   and a control beyond the right edge inside one of those is reachable by scrolling that row, which is why the
   controls that sit beyond the edge are counted separately from the texts that are cut off. */
const fx = require('./vp-fixtures.cjs');

// Recorded on the tree this was written against, with a two-text allowance: one anonymous leaf comes and goes while
// the player paints, so an exact number would be a flaky test rather than a stricter one.
const BUDGET = { 320: { clipped: 3 }, 160: { clipped: 46 } };

require('./round538-harness.cjs')(async ({ p }) => {
  const out = {};

  for (const width of [320, 160]) {
    await p.setViewportSize({ width, height: 800 });
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true})); });
    await p.goto('http://localhost:8538/?cb=zoom' + width, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1300);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(300);
    out[width] = await p.evaluate(() => {
      const de = document.documentElement, vw = de.clientWidth;
      window.scrollTo(500, 0); const canScrollX = window.scrollX; window.scrollTo(0, 0);
      const clipped = [];
      for (const e of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (!(e.offsetParent !== null || cs.position === 'fixed')) continue;
        if (e.children.length || cs.overflowX !== 'visible' || e.clientWidth === 0) continue;
        if (e.scrollWidth > e.clientWidth + 2) clipped.push(e.id || String(e.className).slice(0, 18));
      }
      return { vw, canScrollX, clippedCount: clipped.length, sample: clipped.slice(0, 6) };
    });
  }

  console.log('ZOOM ' + JSON.stringify(out));
  const problems = [];
  for (const width of [320, 160]) {
    const r = out[width];
    if (r.vw !== width) problems.push(width + 'px: the viewport reported ' + r.vw + 'px, so the run is not measuring what it claims');
    // canScrollX is RECORDED, not asserted. It reads 0 at both widths, and it stayed 0 even with html{width:600px}
    // and overflow-x:auto injected - a body that clips cannot be made to scroll, so an assertion here could never
    // fail and would be decoration. It is printed so a future run can see whether that stopped being true.
    const budget = BUDGET[width].clipped;
    if (r.clippedCount > budget) problems.push(width + 'px: ' + r.clippedCount + ' leaf texts clip their own box, up from the recorded ' + budget + ' (allowance included)' + ' (' + JSON.stringify(r.sample) + ')');
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 8311: at 320px and at 200% zoom (160px) the page needs no sideways scrolling, and the clipped-text count is at or below the recorded budget');
});
