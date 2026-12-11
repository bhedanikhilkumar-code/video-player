/* Round 3575: the focus ring changed width for the whole app, and the app's high-contrast ring was believed to
   still take 4px. It did not: the base rule carries outline-width with !important, so it beat both high-contrast
   rules below it - the in-app switch and the OS prefers-contrast path - and a high-contrast user got the normal
   width. This measures the painted ring in normal light, normal dark, in-app high contrast and OS
   prefers-contrast, on three controls across two sections.

   The measurement uses tests/w4-measure.cjs: the ring is the set of rows that gained teal when the control took
   focus, compared against the same control unfocused, with focus applied via focus({preventScroll:true}) so both
   shots are at the same scroll position, and every read waiting for the box to settle. All three exist because
   an earlier version of this file sampled pixels at a rect read mid-fold and reported a settings chip with no
   focus indicator at all.

   The app's own low-fx switch is on for the whole run: it turns off the animated focus glow, which is what made
   an earlier version of this diff count glow rows as ring rows, and leaves the outline being measured untouched.

   What made the settings-body chip unmeasurable was never the chip: its box moves 19px between a rect read and
   a screenshot with scrollY unchanged, so its ring was always compared against the wrong rows. stableShot() in
   the helper now only accepts a screenshot whose box agreed with itself across the shot. The chip is still not
   asserted here - with a stable box it shows no gained ring at all, which is a paint question of its own and not
   a measurement one - and it gets its own round rather than a wider tolerance. */
const { settle, prepare, stableShot, gainRuns, changedRuns } = require('./w4-measure.cjs');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  const out = [];

  const measure = async (mode, id) => {
    if ((await prepare(p, id)) === 'missing') { out.push({ mode, id, missing: true }); return; }
    const off = await stableShot(p, id);
    if (!off) { out.push({ mode, id, unstable: true }); return; }
    if (off.box.w === 0 || off.box.h === 0) { out.push({ mode, id, invisible: true }); return; }
    // focus without letting the browser scroll: the control is already centred by prepare()
    await p.evaluate((elId) => document.getElementById(elId).focus({ preventScroll: true }), id);
    await p.keyboard.press('Shift');
    await settle(p, id);
    const on = await stableShot(p, id);
    if (!on) { out.push({ mode, id, unstable: true }); return; }
    const g = on.box;
    // Every row that gained teal across a window wider than the control, as runs: a complete ring is two runs of
    // the ring's width separated by about the control's height, wherever the paint sits relative to the rect.
    // The window spans BOTH boxes, and the assertion is on run length and separation rather than on absolute
    // position: the settings chip's ring can sit up to 20px from the box getBoundingClientRect reports (measured
    // at +19 in light and -19 in dark), so a check that demanded the ring at row 0 would fail on a control whose
    // ring is painted correctly.
    const x = g.x + Math.round(g.w / 2);
    const y0 = Math.min(off.box.y, g.y) - 40, y1 = Math.max(off.box.y + off.box.h, g.y + g.h) + 40;
    const runs = gainRuns(off.img, on.img, x, y0, y1);
    out.push({ mode, id, fv: g.fv, ow: g.ow, oo: g.oo, runs: runs.map(r => r.len), at: runs.map(r => r.y - g.y), gap: runs.length === 2 ? runs[1].y - runs[0].y : null, h: g.h,
               moved: g.x !== off.box.x || g.y !== off.box.y });
  };

  const boot = async (theme, tag) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true, theme:t})); }, theme);
    await p.goto('http://localhost:8538/?cb=hc' + theme + tag, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1400);
    await p.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      // low-fx is the app's own switch for turning its animations off. The focus glow is animated, and a diff
      // taken while it is arriving counts glow rows as ring rows; the ring itself is an outline, so suppressing
      // the animation leaves the thing being measured untouched.
      document.documentElement.classList.add('low-fx');
      document.querySelectorAll('details').forEach(d => { d.open = true; });
    });
    await p.waitForTimeout(400);
  };

  // Open the Settings section with its own toggle and wait until it is open: at grid-template-rows 0fr its
  // contents have no layout box, so scrolling to one does nothing.
  const openSettings = async () => {
    for (let i = 0; i < 4; i++) {
      const open = await p.evaluate(() => !document.getElementById('settingsH').closest('section').classList.contains('sec-collapsed'));
      if (open) return true;
      await p.evaluate(() => { const sec = document.getElementById('settingsH').closest('section'); const t = sec.querySelector('.sec-toggle'); if (t) t.click(); });
      await p.waitForTimeout(500);
    }
    return p.evaluate(() => !document.getElementById('settingsH').closest('section').classList.contains('sec-collapsed'));
  };

  for (const theme of ['light', 'dark']) {
    await boot(theme, '');
    await openSettings();
    await measure(theme, 'guestBtn339');
    await measure(theme, 'lpRemBtn');
    if (theme === 'light') await measure(theme, 'lpPickBtn');
    await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
    await p.waitForTimeout(300);
    await measure(theme + '+hc', 'lpRemBtn');
    await p.evaluate(() => document.documentElement.classList.remove('high-contrast'));
    if (theme !== 'light') continue;
    // the OS path and forced colours are separate media queries, switched on the same page rather than booting
    // again: a fresh boot costs more than every measurement in this file put together
    await p.emulateMedia({ contrast: 'more' });
    await p.waitForTimeout(300);
    await measure('os-contrast', 'lpRemBtn');
    await p.emulateMedia({ contrast: 'no-preference' });
    // forced colours: the ring is a system colour there, so it is measured as "rows that changed", not as teal.
    // The rule that paints it is the app's own @media (forced-colors: active) { :focus-visible { outline: 3px
    // solid Highlight } } - confirmed against the browser's matched rules, which show that rule matched with
    // outline-color:highlight, and Highlight computing to a dark navy in this browser - so the rule does what it
    // says, and this pins it.
    await p.emulateMedia({ forcedColors: 'active' });
    await p.waitForTimeout(300);
    if ((await prepare(p, 'lpRemBtn')) !== 'missing') {
      const off = await stableShot(p, 'lpRemBtn');
      await p.evaluate(() => document.getElementById('lpRemBtn').focus({ preventScroll: true }));
      await p.keyboard.press('Shift');
      await settle(p, 'lpRemBtn');
      const on = await stableShot(p, 'lpRemBtn');
      if (off && on) {
        const x = on.box.x + Math.round(on.box.w / 2);
        const runs = changedRuns(off.img, on.img, x, on.box.y - 40, on.box.y + on.box.h + 40);
        out.push({ mode: 'forced-colors', id: 'lpRemBtn', fv: on.box.fv, ow: on.box.ow, runs: runs.map(r => r.len), at: runs.map(r => r.y - on.box.y), gap: runs.length === 2 ? runs[1].y - runs[0].y : null, h: on.box.h, moved: on.box.y !== off.box.y, notTeal: true });
      } else out.push({ mode: 'forced-colors', id: 'lpRemBtn', unstable: true });
    }
    await p.emulateMedia({ forcedColors: 'none' });
  }

  console.log('RING ' + JSON.stringify(out));
  const problems = [];
  for (const r of out) {
    if (r.missing) { problems.push(r.mode + '/' + r.id + ': missing'); continue; }
    if (r.invisible) { problems.push(r.mode + '/' + r.id + ': measured nothing - control is not visible'); continue; }
    if (r.unstable) { problems.push(r.mode + '/' + r.id + ': the box would not hold still long enough to photograph it'); continue; }
    if (r.moved) problems.push(r.mode + '/' + r.id + ': the box moved when it took focus, so the two shots are not comparable');
    if (r.notTeal) {
      if (r.runs.length !== 2) { problems.push(r.mode + '/' + r.id + ': ' + r.runs.length + ' runs of change found, expected 2 (one per edge): ' + JSON.stringify(r.at)); continue; }
      if (r.runs[0] < 2 || r.runs[1] < 2) problems.push(r.mode + '/' + r.id + ': forced-colours ring is ' + r.runs.join('/') + ' rows, expected at least 2 at each edge');
      continue;
    }
    const want = /hc|os-contrast/.test(r.mode) ? '4px' : '3px';
    if (!r.fv) problems.push(r.mode + '/' + r.id + ': not keyboard-focused');
    if (r.ow !== want) problems.push(r.mode + '/' + r.id + ': computed width ' + r.ow + ', expected ' + want);
    const wantPx = want === '4px' ? 4 : 3;
    if (!r.runs || r.runs.length !== 2) { problems.push(r.mode + '/' + r.id + ': ' + (r.runs ? r.runs.length : 0) + ' runs of ring found, expected 2 (one per edge), lengths ' + JSON.stringify(r.runs) + ' at ' + JSON.stringify(r.at)); continue; }
    if (r.runs[0] !== wantPx || r.runs[1] !== wantPx) problems.push(r.mode + '/' + r.id + ': painted ring ' + r.runs.join('/') + ' rows, expected ' + wantPx + ' on both edges');
    if (r.gap < r.h - 10 || r.gap > r.h + 10) problems.push(r.mode + '/' + r.id + ': the two edges are ' + r.gap + 'px apart on a ' + r.h + 'px control, so they are not its two edges');
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3575: the ring paints 3px normally, 4px in high contrast both ways, and 2+ rows in forced colours, in the file player and in a settings section');
});
