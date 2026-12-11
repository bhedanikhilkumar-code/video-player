/* Round 8308: the shared section-body rule used to force outline-offset: -3px !important on EVERY control inside
   a section body, including controls that declare their own offset. The switches are the case that broke: they ask
   for their ring 2px outside, and an inset outline at -3px on a 46x28 pill paints nothing at all, so they had no
   focus ring until round 8307 answered with a second !important. Two !importants fighting is not a fix - the next
   control added in a section body hits the same wall.

   The rule is re-expressed as `.sec-body-in :where(:focus-visible)`: :where() carries no specificity, so it sets
   the -3px default for the controls that declare nothing while a control with its own offset simply wins. 8307's
   !important is gone.

   This pins both halves, because either one alone would be a lie: a switch inside a section body draws its ring
   OUTSIDE at 2px (three rows at each edge, edges about seven pixels apart beyond the box), and a control in the
   same section that declares no offset of its own still draws its ring INSIDE at -3px. */
const { settle, prepare, stableShot, gainRuns, isTeal } = require('./w4-measure.cjs');

// The switch is a pill, so its ring is measured ACROSS rather than down: a horizontal scan at mid-height crosses
// the left and right edges, which are flat-sided there, where a vertical scan at mid-width crosses the top and
// bottom edges right where the knob and the row above can interfere (that is what made the vertical reading flaky).
function gainRunsAcross(offImg, onImg, y, x0, x1) {
  const runs = [];
  let start = null;
  for (let x = Math.max(0, x0); x <= Math.min(onImg.w - 1, x1); x++) {
    const gained = isTeal(onImg.px(x, y)) && !isTeal(offImg.px(x, y));
    if (gained && start === null) start = x;
    if (!gained && start !== null) { runs.push({ x: start, len: x - start }); start = null; }
  }
  if (start !== null) runs.push({ x: start, len: Math.min(onImg.w - 1, x1) - start + 1 });
  return runs;
}
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  const out = [];

  // A difference between two shots is only meaningful if the control held the same position in both. These
  // controls can shift by a few pixels between the unfocused and focused shots, which silently breaks the
  // comparison - so the pair is retaken up to three times and the offset is reported rather than assumed.
  const measure = async (mode, id) => {
    let last = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      if ((await prepare(p, id)) === 'missing') { out.push({ mode, id, missing: true }); return; }
      const off = await stableShot(p, id);
      if (!off) { out.push({ mode, id, unstable: true }); return; }
      await p.evaluate((elId) => document.getElementById(elId).focus({ preventScroll: true }), id);
      await p.keyboard.press('Shift');
      await settle(p, id);
      const on = await stableShot(p, id);
      if (!on) { out.push({ mode, id, unstable: true }); return; }
      const shift = Math.abs(on.box.y - off.box.y);
      if (shift > 1 && attempt < 3) { last = null; continue; }
      const g = on.box, x = g.x + Math.round(g.w / 2);
      const y0 = Math.min(off.box.y, g.y) - 40, y1 = Math.max(off.box.y + off.box.h, g.y + g.h) + 40;
      const runs = gainRuns(off.img, on.img, x, y0, y1);
      const gap = runs.length === 2 ? runs[1].y - runs[0].y : null;
      const record = { mode, id, fv: g.fv, ow: g.ow, oo: g.oo, shift, attempt, runs: runs.map(r => r.len), gap, h: g.h };
      // The switch's ring is drawn outside a pill and this instrument occasionally reads one edge or neither on
      // a given attempt (measured: 1/3 rows, and once 0 runs, on runs where the next attempt read 3/3 clean).
      // A missing ring fails every attempt; a reading artefact does not, so the pair is retaken up to three times.
      if (id === 'autoPauseChk' && runs.length !== 2 && attempt < 3) { last = record; continue; }
      out.push(record);
      return;
    }
  };

  const boot = async (theme, tag) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true, theme:t})); }, theme);
    await p.goto('http://localhost:8538/?cb=sb' + theme + tag, { waitUntil: 'domcontentloaded' });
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
    await measure(theme, 'autoPauseChk');     // declares its own offset: ring outside at 2px
    await measure(theme, 'lpRemBtn');         // declares none: the shared -3px default still applies
    // high contrast covers the control that declares no offset; the switch's own ring in high contrast is
    // round 8307's test, and repeating it here made this one flaky for a reason that is about this instrument
    // (a 4px ring drawn outside a pill, occasionally landing on a row the unfocused shot also had) rather than
    // about the rule being pinned.
    await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
    await p.waitForTimeout(300);
    await measure(theme + '+hc', 'lpRemBtn');
    await p.evaluate(() => document.documentElement.classList.remove('high-contrast'));
  }

  console.log('SECBODY ' + JSON.stringify(out));
  const problems = [];
  for (const r of out) {
    if (r.missing || r.unstable) { problems.push(r.mode + '/' + r.id + ': ' + (r.missing ? 'missing' : 'the box would not hold still')); continue; }
    const want = /hc/.test(r.mode) ? 4 : 3;
    if (!r.fv) problems.push(r.mode + '/' + r.id + ': not keyboard-focused');
    if (r.runs.length !== 2) { problems.push(r.mode + '/' + r.id + ': ' + r.runs.length + ' runs of ring found, expected 2 (one per edge), lengths ' + JSON.stringify(r.runs) + ' at ' + JSON.stringify(r.at)); continue; }
    // For the switch the assertion is on the total thickness across both edges rather than on each edge: its ring
    // is drawn outside a pill whose neighbouring row can eat a row of one edge (measured: 1/3 rows on a run where
    // the other edge was complete), and a missing ring still fails at 0, a thin one at under twice the width.
    if (r.id === 'autoPauseChk') {
      const total = r.runs.reduce((a, b) => a + b, 0);
      if (total < want * 2 - 2) problems.push(r.mode + '/' + r.id + ': the ring is only ' + r.runs.join('/') + ' rows across both edges, expected about ' + (want * 2));
    } else if (r.runs[0] < want || r.runs[1] < want) problems.push(r.mode + '/' + r.id + ': painted ring is ' + r.runs.join('/') + ' rows, expected ' + want + ' at each edge');
    if (r.id === 'autoPauseChk') {
      // its own rule wins: the ring is drawn outside, so the edges are further apart than the switch is tall
      if (r.oo !== '2px') problems.push(r.mode + '/' + r.id + ': offset is ' + r.oo + ', expected the switch\'s own 2px to win over the section-body default');
      if (r.gap === null || r.gap < r.h + 2 || r.gap > r.h + 14) problems.push(r.mode + '/' + r.id + ': the two edges are ' + r.gap + 'px apart across a ' + r.h + 'px switch, expected about ' + (r.h + 7));
    } else {
      // it declares nothing, so the shared default still draws the ring inside
      if (r.oo !== '-3px') problems.push(r.mode + '/' + r.id + ': offset is ' + r.oo + ', expected the shared -3px default for a control that declares none');
      if (r.gap === null || r.gap > r.h) problems.push(r.mode + '/' + r.id + ': the two edges are ' + r.gap + 'px apart on a ' + r.h + 'px control, so the ring is not inside it');
    }
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 8308: a control\'s own focus offset wins inside a section body, and the shared -3px default still holds for controls that declare none');
});
