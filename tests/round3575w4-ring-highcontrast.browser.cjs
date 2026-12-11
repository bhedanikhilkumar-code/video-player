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

   The settings-body chip that started all this is still NOT covered: with the glow suppressed it reads a full
   ring in dark (two runs of 3, 45px apart on a 48px control) but only one edge in light, because one of its
   edge rows is already teal-ish when unfocused, so "rows that gained teal" cannot see it. That needs a different
   instrument than a difference, not a wider tolerance, so it stays out until it has one. */
const { decodePNG, settle, prepare, gainRuns } = require('./w4-measure.cjs');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  const out = [];

  const boxOf = (id) => p.evaluate((elId) => {
    const e = document.getElementById(elId); const r = e.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), fv: e.matches(':focus-visible'), ow: getComputedStyle(e).outlineWidth };
  }, id);

  const measure = async (mode, id) => {
    if ((await prepare(p, id)) === 'missing') { out.push({ mode, id, missing: true }); return; }
    const before = await boxOf(id);
    if (before.w === 0 || before.h === 0) { out.push({ mode, id, invisible: true }); return; }
    const offImg = decodePNG(await p.screenshot());
    await p.evaluate((elId) => document.getElementById(elId).focus({ preventScroll: true }), id);
    await p.keyboard.press('Shift');
    await settle(p, id);   // settle only: prepare would blur it again
    const g = await boxOf(id);
    const onImg = decodePNG(await p.screenshot());
    // Every row that gained teal across a window wider than the control, as runs: a complete ring is two runs of
    // the ring's width separated by about the control's height, wherever the paint sits relative to the rect.
    const x = g.x + Math.round(g.w / 2);
    const runs = gainRuns(offImg, onImg, x, g.y - 40, g.y + g.h + 40);
    out.push({ mode, id, fv: g.fv, ow: g.ow, runs: runs.map(r => r.len), gap: runs.length === 2 ? runs[1].y - runs[0].y : null, h: g.h, moved: g.x !== before.x || g.y !== before.y });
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

  for (const theme of ['light', 'dark']) {
    await boot(theme, '');
    for (const id of ['lpRemBtn', 'lpPickBtn', 'clipAddB585']) await measure(theme, id);
    await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
    await p.waitForTimeout(300);
    await measure(theme + '+hc', 'lpRemBtn');
    await p.evaluate(() => document.documentElement.classList.remove('high-contrast'));
  }

  await boot('light', 'os');
  await p.emulateMedia({ contrast: 'more' });
  await p.waitForTimeout(300);
  await measure('os-contrast', 'lpRemBtn');

  console.log('RING ' + JSON.stringify(out));
  const problems = [];
  for (const r of out) {
    if (r.missing) { problems.push(r.mode + '/' + r.id + ': missing'); continue; }
    if (r.invisible) { problems.push(r.mode + '/' + r.id + ': measured nothing - control is not visible'); continue; }
    if (r.moved) problems.push(r.mode + '/' + r.id + ': the box moved when it took focus, so the two shots are not comparable');
    const want = /hc|os-contrast/.test(r.mode) ? '4px' : '3px';
    if (!r.fv) problems.push(r.mode + '/' + r.id + ': not keyboard-focused');
    if (r.ow !== want) problems.push(r.mode + '/' + r.id + ': computed width ' + r.ow + ', expected ' + want);
    const wantPx = want === '4px' ? 4 : 3;
    if (!r.runs || r.runs.length !== 2) { problems.push(r.mode + '/' + r.id + ': ' + (r.runs ? r.runs.length : 0) + ' runs of ring found, expected 2 (one per edge): ' + JSON.stringify(r.runs)); continue; }
    if (r.runs[0] !== wantPx || r.runs[1] !== wantPx) problems.push(r.mode + '/' + r.id + ': painted ring ' + r.runs.join('/') + ' rows, expected ' + wantPx + ' on both edges');
    if (r.gap < r.h - 10 || r.gap > r.h + 10) problems.push(r.mode + '/' + r.id + ': the two edges are ' + r.gap + 'px apart on a ' + r.h + 'px control, so they are not its two edges');
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3575: the ring paints 3px normally and 4px in high contrast, in-app and from the OS alike, in the file player and in a settings section');
});
