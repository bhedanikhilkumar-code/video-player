/* Round 3537: the frame review dialog is the one surface that ignores big-text mode
   completely - every label stays at its default size while chips elsewhere go to 17px. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const run = async (bigText) => {
    await p.evaluate((bigText) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigText })); }, bigText);
    await p.goto('http://localhost:8538/?cb=rbt' + (bigText ? '1' : '0'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1700);
    await p.evaluate(() => { const d = document.getElementById('lpGalSum285'); const det = d ? d.closest('details') : null; if (det && !det.open) d.click(); });
    await p.waitForTimeout(500);
    for (let i = 0; i < 2; i++) {
      await p.evaluate((i) => { const v = document.getElementById('lpVideo'); if (v) v.currentTime = 1 + i; document.getElementById('lpGalAdd285').click(); }, i);
      await p.waitForTimeout(1300);
    }
    await p.evaluate(() => { const b = document.getElementById('galReview494'); if (b && !b.disabled) b.click(); });
    await p.waitForTimeout(900);
    const r = await p.evaluate(() => {
      const d = document.getElementById('galReviewDialog494');
      const fs = (id) => { const e = document.getElementById(id); return e ? parseFloat(getComputedStyle(e).fontSize) : null; };
      return { open: !!(d && d.open), next: fs('galReviewNext494'), prev: fs('galReviewPrev494'), close: fs('galReviewClose494'), chip: (() => { const c = document.querySelector('#lpGalSum285') || document.querySelector('.chip'); return c ? parseFloat(getComputedStyle(c).fontSize) : null; })(), big: document.documentElement.classList.contains('big-text') };
    });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    return r;
  };
  const big = await run(true);
  const normal = await run(false);
  console.log('MEASURED ' + JSON.stringify({ big, normal }));
  const problems = [];
  if (!big.open || !normal.open) problems.push('the frame review dialog did not open');
  if (!big.big) problems.push('big-text mode is not on');
  for (const k of ['next', 'prev', 'close']) {
    if (big[k] !== null && big[k] <= normal[k]) problems.push('the ' + k + ' button is ' + big[k] + 'px in big-text mode against ' + normal[k] + 'px normally, so the dialog ignores the setting');
  }
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3537: the frame review dialog follows big-text mode');
});
