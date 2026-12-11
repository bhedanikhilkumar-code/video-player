/* Round 8303: the subtitle search box opted out of the app's focus ring. Its own rule sets outline: none at
   ID specificity, so the app's 3px :focus-visible ring never reached it, and the only thing a keyboard user
   got was a one-pixel teal border tint plus the soft glass glow - a much weaker indicator than every control
   around it. The app's standard is a 3px ring, 4px in high contrast. This measures the painted ring as rows
   that gained the app's teal at each edge: one row is the border tint, three is the ring. */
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
    out.push({ mode, id, fv: g.fv, ow: g.ow, oo: g.oo, runs: runs.map(r => r.len), at: runs.map(r => r.y - g.y), h: g.h });
  };

  const boot = async (theme, tag) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true, theme:t})); }, theme);
    await p.goto('http://localhost:8538/?cb=srch' + theme + tag, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1400);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.documentElement.classList.add('low-fx'); });
    await p.waitForTimeout(200);
  };

  for (const theme of ['light', 'dark']) {
    await boot(theme, '');
    await measure(theme, 'lpSubSearchQ');
    await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
    await p.waitForTimeout(300);
    await measure(theme + '+hc', 'lpSubSearchQ');
    await p.evaluate(() => document.documentElement.classList.remove('high-contrast'));
  }

  console.log('SEARCH ' + JSON.stringify(out));
  const problems = [];
  for (const r of out) {
    if (r.missing || r.unstable) { problems.push(r.mode + '/' + r.id + ': ' + (r.missing ? 'missing' : 'the box would not hold still')); continue; }
    const want = /hc/.test(r.mode) ? 4 : 3;
    if (!r.fv) problems.push(r.mode + '/' + r.id + ': not keyboard-focused');
    if (r.runs.length !== 2) { problems.push(r.mode + '/' + r.id + ': ' + r.runs.length + ' runs of ring found, expected 2 (one per edge), lengths ' + JSON.stringify(r.runs) + ' at ' + JSON.stringify(r.at)); continue; }
    if (r.runs[0] < want || r.runs[1] < want) problems.push(r.mode + '/' + r.id + ': painted ring is ' + r.runs.join('/') + ' rows, expected ' + want + ' at each edge (one row is the border tint, not a ring)');
  }
  if (problems.length) { problems.forEach(x => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 8303: the subtitle search box paints the app\'s 3px focus ring, and 4px in high contrast');
});
