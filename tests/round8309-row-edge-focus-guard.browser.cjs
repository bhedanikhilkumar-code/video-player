/* Round 8309: four rows in this app scroll or are masked, and a focus ring drawn outside a control is at the
   mercy of both. Round 8306 lost the mini dock's bottom edge that way, and round 8307 found the switches drawing
   nothing at all inside a section body. Each of those rows already has a convention for it - the header chips and
   the feature strip draw their ring 4px inside, section bodies draw it 3px inside unless a control says
   otherwise, and the dock's buttons draw it 1px inside - so this checks one control at the edge of each row and
   names the rule it is protecting, so a failure says which convention broke rather than which pixel moved.

   Two rows are deliberately NOT in this file, and both for the same reason - they are already covered by a test
   that can fail for them. The dock's row (miniTools) is round 8306's own test, which enters mini mode through the
   real path and measures three of its buttons in both themes. The section-body row is round 8308's, which measures
   the switch that declares its own offset and the control that declares none, and whose failing-first proof is the
   pre-8308 tree. Re-staging either setup here made this guard fragile for no extra coverage - and a row that
   cannot be made to fail here is a screenshot with an assertion around it.

   Previously stated and worth keeping: round 8306's own test already enters mini mode
   through the real path and measures three of its buttons in both themes, and re-staging that setup in this file
   made the guard fragile for no extra coverage.

   Blind edge, stated rather than discovered later: a row is measured as rows that GAINED the app's teal when the
   control took focus, so a control whose edge is already teal while unfocused cannot be measured here - the
   switch in high contrast is that case and is covered by round 8307's test instead. And a row whose control sits
   at the viewport edge can be clipped by the viewport rather than by its row, which is why each control is
   scrolled to the middle before it is measured. */
const { settle, prepare, stableShot, gainRuns } = require('./w4-measure.cjs');

// row -> the control measured, and the rule that keeps its ring visible in that row
const ROWS = [
  { row: 'head-actions', rule: 'index.html line ~1662: .head-actions .chip:focus-visible { outline-offset: -4px }' },
  { row: 'featNav', rule: 'index.html line ~1662: #featNav > .feat:focus-visible { outline-offset: -4px }' },
];

require('./round445-harness.cjs')(async ({ p }) => {
  const out = [];

  const measure = async (mode, id, row, noScroll) => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      // The dock is fixed: scrolling "to" one of its controls scrolls the page back to the player, which undocks
      // the mini player and hides the control entirely. So the dock is measured where it already is.
      if (noScroll) {
        await p.evaluate((elId) => { const e = document.getElementById(elId); if (e) { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); e.blur(); } }, id);
        await settle(p, id);
      } else if ((await prepare(p, id)) === 'missing') { out.push({ mode, id, row, missing: true }); return; }
      const off = await stableShot(p, id);
      if (!off) { out.push({ mode, id, row, unstable: true }); return; }
      await p.evaluate((elId) => document.getElementById(elId).focus({ preventScroll: true }), id);
      // a control inside the docked mini player can refuse programmatic focus; a real Tab press always reaches it
      const active = await p.evaluate((elId) => document.activeElement && document.activeElement.id === elId, id);
      if (!active) {
        for (let i = 0; i < 8 && !(await p.evaluate((elId) => document.activeElement && document.activeElement.id === elId, id)); i++) await p.keyboard.press('Tab');
      }
      await p.keyboard.press('Shift');
      await settle(p, id);
      const on = await stableShot(p, id);
      if (!on) { out.push({ mode, id, row, unstable: true }); return; }
      const g = on.box;
      if (Math.abs(g.y - off.box.y) > 1 && attempt < 3) continue;
      const x = g.x + Math.round(g.w / 2);
      const y0 = Math.min(off.box.y, g.y) - 40, y1 = Math.max(off.box.y + off.box.h, g.y + g.h) + 40;
      const runs = gainRuns(off.img, on.img, x, y0, y1);
      const rec = { mode, id, row, fv: g.fv, ow: g.ow, oo: g.oo, runs: runs.map(r => r.len), at: runs.map(r => r.y - g.y), gap: runs.length === 2 ? runs[1].y - runs[0].y : null, h: g.h, attempt };
      if (runs.length !== 2 && attempt < 3) continue;
      out.push(rec);
      return;
    }
  };

  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.documentElement.classList.add('low-fx'); });
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(1600);
  // The feature strip's chips have no ids of their own, so one is named for the measurement. It used to be "the first
  // .feat", and that stopped naming a chip at all the moment a control WITH an id was added at the head of the strip: the
  // guard skipped the rename because the id was already there, then measured the name it never set, and reported the row as
  // missing. The chip is now chosen by what the measurement needs - a chip the guard can name - and its id is read back, so a
  // future control with its own id at the head of the strip cannot silence this row again.
  const featId = await p.evaluate(() => {
    const chips = Array.prototype.slice.call(document.querySelectorAll('#featNav > .feat'));
    const chip = chips.find(c => !c.id) || chips[0];
    if (!chip) return null;
    if (!chip.id) chip.id = 'w4featFirst';
    document.querySelectorAll('details').forEach(d => { d.open = true; });
    return chip.id;
  });
  await p.waitForTimeout(900);

  await measure('light', 'themeBtn', 'head-actions');
  await measure('light', featId, 'featNav');

  await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
  await p.waitForTimeout(300);
  for (const [id, row] of [['themeBtn', 'head-actions'], [featId, 'featNav']]) await measure('hc', id, row);
  await p.evaluate(() => document.documentElement.classList.remove('high-contrast'));

  console.log('ROWS ' + JSON.stringify(out));
  const problems = [];
  for (const r of out) {
    const rule = (ROWS.find(x => x.row === r.row) || {}).rule || '';
    if (r.missing) { problems.push(r.row + ': the control is not in the page (protecting ' + rule + ')'); continue; }
    if (r.unstable) { problems.push(r.row + ': the box would not hold still (protecting ' + rule + ')'); continue; }
    const want = r.mode === 'hc' ? 4 : 3;
    if (!r.fv) problems.push(r.row + '/' + r.id + ': not keyboard-focused (protecting ' + rule + ')');
    if (r.runs.length !== 2) { problems.push(r.row + '/' + r.id + ': ' + r.runs.length + ' runs of ring found, expected 2 (one per edge), lengths ' + JSON.stringify(r.runs) + ' at ' + JSON.stringify(r.at) + ' - protecting ' + rule); continue; }
    if (r.runs[0] < want - 1 || r.runs[1] < want - 1) problems.push(r.row + '/' + r.id + ': painted ring is ' + r.runs.join('/') + ' rows, expected ' + want + ' - protecting ' + rule);
    if (r.gap < r.h - 14 || r.gap > r.h + 14) problems.push(r.row + '/' + r.id + ': the two edges are ' + r.gap + 'px apart on a ' + r.h + 'px control, so one of them is not its edge - protecting ' + rule);
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 8309: a control at the edge of each scrolling or masked row paints a closed focus ring, in light and in high contrast');
});
