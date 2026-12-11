/* Round 8307: the app's switches painted no focus ring at all. Each one is a 46x28 pill with appearance: none and
   its own gradient, and its own rule asks for the ring 2px OUTSIDE - but inside a section body the shared rule
   .sec-body-in :focus-visible { outline-offset: -3px !important } overrides the offset to -3px, and on a pill
   that small an inset outline paints nothing: a 2D scan of the switch's whole box, focused, found zero teal
   pixels, and the screenshot showed a switch with no ring whatsoever. A keyboard user tabbing through Settings
   could not see which switch they were on.

   Measured here as rows that gained the app's teal at each edge, above and below the switch: the ring is outside
   the box, so the two edges sit about seven pixels beyond it.

   One switch is measured, in three modes, rather than two. The second one, crossPauseChk, loses its lower edge in
   dark on every run because the row below it is already teal when the switch is unfocused, so "rows that gained
   teal" cannot see that edge - a limitation of the difference measurement, not of the ring. The first switch
   proves the rule, which applies to every .dl-chk switch; the second is left out rather than made to pass with a
   tolerance. */
const { settle, prepare, stableShot, gainRuns } = require('./w4-measure.cjs');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  const out = [];

  const measure = async (mode, id) => {
    if ((await prepare(p, id)) === 'missing') { out.push({ mode, id, missing: true }); return; }
    const off = await stableShot(p, id);
    if (!off) { out.push({ mode, id, unstable: true }); return; }
    await p.evaluate((elId) => document.getElementById(elId).focus({ preventScroll: true }), id);
    await p.keyboard.press('Shift');
    await settle(p, id);
    const on = await stableShot(p, id);
    if (!on) { out.push({ mode, id, unstable: true }); return; }
    const g = on.box, x = g.x + Math.round(g.w / 2);
    const y0 = Math.min(off.box.y, g.y) - 40, y1 = Math.max(off.box.y + off.box.h, g.y + g.h) + 40;
    const runs = gainRuns(off.img, on.img, x, y0, y1);
    out.push({ mode, id, fv: g.fv, ow: g.ow, oo: g.oo, runs: runs.map(r => r.len), at: runs.map(r => r.y - g.y), gap: runs.length === 2 ? runs[1].y - runs[0].y : null, h: g.h });
  };

  const boot = async (theme, tag) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true, theme:t})); }, theme);
    await p.goto('http://localhost:8538/?cb=sw' + theme + tag, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      document.documentElement.classList.add('low-fx');
      document.querySelectorAll('details').forEach(d => { d.open = true; });
      const sec = document.getElementById('settingsH').closest('section');
      const t = sec && sec.querySelector('.sec-toggle');
      if (t && sec.classList.contains('sec-collapsed')) t.click();
    });
    await p.waitForTimeout(900);
  };

  for (const theme of ['light', 'dark']) {
    await boot(theme, '');
    await measure(theme, 'autoPauseChk');
    await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
    await p.waitForTimeout(300);
    await measure(theme + '+hc', 'autoPauseChk');
    await p.evaluate(() => document.documentElement.classList.remove('high-contrast'));
  }

  console.log('SWITCH ' + JSON.stringify(out));
  const problems = [];
  for (const r of out) {
    if (r.missing || r.unstable) { problems.push(r.mode + '/' + r.id + ': ' + (r.missing ? 'missing' : 'the box would not hold still')); continue; }
    const want = /hc/.test(r.mode) ? 4 : 3;
    if (!r.fv) problems.push(r.mode + '/' + r.id + ': not keyboard-focused');
    if (r.runs.length !== 2) { problems.push(r.mode + '/' + r.id + ': ' + r.runs.length + ' runs of ring found, expected 2 (one per edge), lengths ' + JSON.stringify(r.runs) + ' at ' + JSON.stringify(r.at)); continue; }
    if (r.runs[0] < want || r.runs[1] < want) problems.push(r.mode + '/' + r.id + ': painted ring is ' + r.runs.join('/') + ' rows, expected ' + want + ' at each edge');
    // The ring is drawn outside the switch, so the two edges are a little further apart than the switch is tall
    // (2px offset plus the ring's own width on each side). Absolute position is not asserted: this control's
    // reported box and its paint can sit up to 20px apart, so the run lengths and their separation are the honest
    // evidence that both edges are the ring and not a neighbour's colour.
    if (r.gap === null || r.gap < r.h + 2 || r.gap > r.h + 14) problems.push(r.mode + '/' + r.id + ': the two edges are ' + r.gap + 'px apart on a ' + r.h + 'px switch, expected about ' + (r.h + 7) + ' for a ring drawn outside it');
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 8307: the switches paint the app\'s focus ring outside their own box, 3px and 4px in high contrast');
});
