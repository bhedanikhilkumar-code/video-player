/* Round 3545: the two accessibility modes fight. Bigger tap targets sets chips to 15px from a
   stylesheet that loads after the big-text rule, so on a surface with no more specific rule -
   the mini sleep sheet is one - turning BOTH on makes the text smaller than big text alone
   (15px against 17px). Tap size is not text size. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 844, height: 390 });
  const run = async (modes) => {
    await p.evaluate((modes) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, modes))); }, modes);
    await p.goto('http://localhost:8538/?cb=btb' + Object.keys(modes).join(''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(800);
    await p.evaluate(() => { const i = document.getElementById('linkInput'); i.value = 'dQw4w9WgXcQ'; i.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('loadBtn').click(); });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const m = document.getElementById('sleepMinutes'); m.value = '5'; m.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('sleepStart').click(); });
    await p.waitForTimeout(600);
    let miniOn = false;
    for (let i = 0; i < 14 && !miniOn; i++) {
      await p.evaluate(() => window.scrollBy(0, 220));
      await p.waitForTimeout(300);
      miniOn = await p.evaluate(() => /is-mini/.test(document.getElementById('playerDock').className));
    }
    if (!miniOn) return { err: 'the dock never took over' };
    await p.evaluate(() => document.getElementById('miniSizeBtn304').click());
    await p.waitForTimeout(700);
    await p.evaluate(() => { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); });
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const s = document.getElementById('miniSleepSheet3390');
      if (!s) return { err: 'no sheet' };
      const ctrls = [...s.querySelectorAll('button')].map((e) => ({ id: e.id, fs: parseFloat(getComputedStyle(e).fontSize), h: Math.round(e.getBoundingClientRect().height) }));
      return { open: s.open === true, ctrls };
    });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    return r;
  };
  const both = await run({ bigTap: true, bigText: true });
  const textOnly = await run({ bigText: true });
  console.log('MEASURED ' + JSON.stringify({ both, textOnly }));
  const problems = [];
  if (both.err || textOnly.err) problems.push('could not reach the sheet: ' + (both.err || textOnly.err));
  else {
    if (!both.open || !textOnly.open) problems.push('the mini sleep sheet did not open');
    const bothMin = Math.min(...both.ctrls.map((c) => c.fs));
    const textMin = Math.min(...textOnly.ctrls.map((c) => c.fs));
    if (textMin < 17) problems.push('big text alone gives ' + textMin + 'px here, so the baseline moved');
    if (bothMin < 17) problems.push('with both modes on these labels are ' + bothMin + 'px against ' + textMin + 'px with big text alone - turning on tap targets makes the text smaller');
    for (const c of both.ctrls) if (c.h < 44) problems.push(c.id + ' lost its tap size: ' + c.h + 'px');
  }
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3545: with both modes on, the sheet keeps 17px text and 44px targets');
});
