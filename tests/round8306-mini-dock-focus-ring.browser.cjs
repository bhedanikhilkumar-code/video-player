/* Round 8306: the dock's controls sit in a horizontally scrolling row (.mt-more-b, overflow: auto) inside the
   dock card, and the app's focus ring is an outline at offset +2px drawn OUTSIDE the control. The row clipped its
   bottom edge, so every dock button showed a three-sided ring: measured at three teal rows above the button and
   only faint tint rows where the bottom edge should be. The ring is drawn inside the control now - a 1px companion
   at the edge and the 3px ring just inside it, both inside the button's own box - so nothing can clip it.

   The dock is a fixed-height card, so the change must not move anything: the dock's height and top, the video
   frame's height, the scrolling row's height and its overflow, the bar's position and the document's horizontal
   overflow are all recorded from the tree before the change and required to be identical after it. */
const { settle, prepare, stableShot, gainRuns } = require('./w4-measure.cjs');

// measured on the tree before this change (390x844, mini dock, light)
const BASE = { dockH: 352, dockTop: 484, rowH: 104, rowScroll: 0, barH: 20, barTop: 815, frameH: 200, docScroll: 0 };

require('./round445-harness.cjs')(async ({ p }) => {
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
    // The ring is drawn inside the button now, so the focused shot is read directly: the only teal inside a dock
    // button is its ring. A difference against the unfocused shot cannot see an edge whose rows were already teal
    // for another reason, which is what made one of these buttons look like it had a missing bottom edge.
    const g = on.box, x = g.x + Math.round(g.w / 2);
    const y0 = Math.min(off.box.y, g.y) - 40, y1 = Math.max(off.box.y + off.box.h, g.y + g.h) + 40;
    const runs = gainRuns(off.img, on.img, x, y0, y1);
    out.push({ mode, id, fv: g.fv, ow: g.ow, oo: g.oo, runs: runs.map(r => r.len), at: runs.map(r => r.y - g.y), gap: runs.length === 2 ? runs[1].y - runs[0].y : null, h: g.h });
  };

  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.documentElement.classList.add('low-fx'); });
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(1600);
  await p.evaluate(() => { window.scrollTo({ top: 3000, behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
  await p.waitForTimeout(500);

  const metrics = () => p.evaluate(() => {
    const dock = document.getElementById('playerDock'), row = dock.querySelector('.mt-more-b'), bar = document.getElementById('miniBar');
    const frame = dock.querySelector('iframe') || dock.querySelector('.frame-wrap');
    const r = dock.getBoundingClientRect();
    return { dockH: Math.round(r.height), dockTop: Math.round(r.top), rowH: Math.round(row.getBoundingClientRect().height), rowScroll: row.scrollWidth - row.clientWidth, barH: Math.round(bar.getBoundingClientRect().height), barTop: Math.round(bar.getBoundingClientRect().top), frameH: frame ? Math.round(frame.getBoundingClientRect().height) : null, docScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });

  const before = await metrics();
  for (const id of ['miniMute', 'miniFav', 'miniLater']) await measure('light', id);
  await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
  await p.waitForTimeout(300);
  for (const id of ['miniMute', 'miniFav', 'miniLater']) await measure('hc', id);
  await p.evaluate(() => document.documentElement.classList.remove('high-contrast'));
  await p.waitForTimeout(300);
  const after = await metrics();

  // evidence: the dock with one of its buttons focused
  await p.evaluate(() => document.getElementById('miniMute').focus({ preventScroll: true }));
  await p.keyboard.press('Shift');
  await p.waitForTimeout(300);
  const g = await p.evaluate(() => { const r = document.getElementById('playerDock').getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; });
  await p.screenshot({ path: '/downloads/w4-dock-ring.png', clip: { x: Math.max(0, g.x), y: Math.max(0, g.y), width: Math.min(g.w, 390), height: Math.min(g.h, 844 - Math.max(0, g.y)) } });

  console.log('DOCKRING ' + JSON.stringify({ before, after, out }));
  const problems = [];
  for (const k of Object.keys(BASE)) if (before[k] !== after[k]) problems.push('the dock changed shape: ' + k + ' was ' + before[k] + ', is now ' + after[k]);
  for (const k of Object.keys(BASE)) if (before[k] !== BASE[k]) problems.push('the dock does not match the tree this was measured on: ' + k + ' is ' + before[k] + ', recorded ' + BASE[k]);
  for (const r of out) {
    if (r.missing || r.unstable) { problems.push(r.mode + '/' + r.id + ': ' + (r.missing ? 'missing' : 'box would not hold still')); continue; }
    const want = r.mode === 'hc' ? 4 : 3;
    if (!r.fv) problems.push(r.mode + '/' + r.id + ': not keyboard-focused');
    if (r.runs.length !== 2) { problems.push(r.mode + '/' + r.id + ': ' + r.runs.length + ' runs of ring, expected 2 (one per edge), lengths ' + JSON.stringify(r.runs) + ' at ' + JSON.stringify(r.at)); continue; }
    if (r.runs[0] < want || r.runs[1] < want) problems.push(r.mode + '/' + r.id + ': painted ring is ' + r.runs.join('/') + ' rows, expected ' + want + ' at each edge');
    if (r.gap < r.h - 12 || r.gap > r.h + 6) problems.push(r.mode + '/' + r.id + ': the two edges are ' + r.gap + 'px apart on a ' + r.h + 'px control, so one of them is not the control\'s edge');
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 8306: the dock\'s buttons paint a closed focus ring inside their own box, 3px and 4px in high contrast, and the dock has not moved');
});
