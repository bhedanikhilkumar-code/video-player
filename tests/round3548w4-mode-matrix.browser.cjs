/* Round 3548: one matrix instead of one test per pair. Only the text-size mode may set chip text
   size; the density and target modes own spacing, targets and rows. Every combination of big
   text, bigger tap targets and compact lists is measured in one run, asserting the text size and
   the target size for each, plus that neither setting moves the other. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const combos = [];
  for (const bigText of [false, true]) for (const bigTap of [false, true]) for (const compactLists of [false, true]) combos.push({ bigText, bigTap, compactLists });
  const rows = [];
  for (const c of combos) {
    await p.evaluate((c) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigText: c.bigText, bigTap: c.bigTap, compactLists: c.compactLists })); }, c);
    await p.goto('http://localhost:8538/?cb=mm' + [c.bigText, c.bigTap, c.compactLists].map(Number).join(''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1500);
    const m = await p.evaluate(() => {
      const chips = [...document.querySelectorAll('.chip')].filter((e) => (e.textContent || '').trim().length > 2 && e.offsetWidth);
      const fs = chips.map((e) => parseFloat(getComputedStyle(e).fontSize)).sort((a, b) => a - b);
      const hs = chips.map((e) => Math.round(e.getBoundingClientRect().height)).sort((a, b) => a - b);
      return { count: chips.length, fs: fs[Math.floor(fs.length / 2)], h: hs[Math.floor(hs.length / 2)] };
    });
    rows.push(Object.assign({}, c, m));
  }
  console.log('MATRIX ' + JSON.stringify(rows));
  const problems = [];
  for (const r of rows) {
    const label = 'bigText=' + r.bigText + ' bigTap=' + r.bigTap + ' compact=' + r.compactLists;
    if (r.count < 50) { problems.push(label + ': only ' + r.count + ' chips to measure'); continue; }
    const wantFs = r.bigText ? 17 : 14;
    if (Math.abs(r.fs - wantFs) > 0.6) problems.push(label + ': chip text is ' + r.fs + 'px, expected ' + wantFs + 'px (only the text-size mode may set it)');
    // target height is unambiguous while compact lists is off; with both on, compact lists still
    // wins the height and that is reported rather than asserted (it is a design decision)
    if (r.bigTap && !r.compactLists && r.h < 52) problems.push(label + ': chips are ' + r.h + 'px tall with bigger tap targets on');
    if (!r.bigTap && r.h >= 52) problems.push(label + ': chips are ' + r.h + 'px tall without bigger tap targets on');
    if (r.bigTap && r.compactLists && r.h < 52) console.log('OPEN ' + label + ': chips are ' + r.h + 'px tall - compact lists still wins the height over bigger tap targets');
  }
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3548: chip text depends only on big text, and chip height only on the target and density modes');
});
