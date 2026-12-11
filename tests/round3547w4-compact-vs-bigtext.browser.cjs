/* Round 3547: the second mode pair that fights. Compact lists sets chips to 13px and loads after
   the big-text rule, so with both on the words shrink from 17px to 13px - smaller than the
   default 14px. Density is not size. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const run = async (modes) => {
    await p.evaluate((modes) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, modes))); }, modes);
    await p.goto('http://localhost:8538/?cb=cv' + Object.keys(modes).join(''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(800);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1700);
    return p.evaluate(() => {
      const chips = [...document.querySelectorAll('.chip')].filter((e) => (e.textContent || '').trim().length > 2 && e.offsetWidth);
      const fs = chips.map((e) => parseFloat(getComputedStyle(e).fontSize)).sort((a, b) => a - b);
      return { cls: document.documentElement.className, count: chips.length, median: fs[Math.floor(fs.length / 2)], max: fs[fs.length - 1], sample: (chips[0] || {}).textContent ? chips[0].textContent.trim().slice(0, 16) : null };
    });
  };
  const both = await run({ compactLists: true, bigText: true });
  const compactOnly = await run({ compactLists: true });
  const textOnly = await run({ bigText: true });
  console.log('MEASURED ' + JSON.stringify({ both, compactOnly, textOnly }));
  const problems = [];
  if (both.count < 50) problems.push('too few chips on screen (' + both.count + ')');
  if (textOnly.median !== 17) problems.push('big text alone gives a median of ' + textOnly.median + 'px, so the baseline moved');
  if (compactOnly.median >= 17) problems.push('compact lists alone is already ' + compactOnly.median + 'px, so this proves nothing');
  if (both.median < 17) problems.push('with both on the median chip is ' + both.median + 'px: compact lists is overriding the text-size mode');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3547: with compact lists and big text on, chips keep 17px');
});
