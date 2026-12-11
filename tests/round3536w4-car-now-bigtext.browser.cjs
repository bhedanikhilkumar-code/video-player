/* Round 3536: big-text mode grows the car dialog's title, hint and exit chip but leaves the
   now-playing status line at 15px - the one line a driver glances at. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const run = async (bigText) => {
    await p.evaluate((bigText) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigText })); }, bigText);
    await p.goto('http://localhost:8538/?cb=cn' + (bigText ? '1' : '0'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1600);
    await p.evaluate(() => document.getElementById('carBtn287').click());
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const d = document.getElementById('vpCar287');
      const fs = (sel) => { const e = document.querySelector(sel); return e ? parseFloat(getComputedStyle(e).fontSize) : null; };
      return { opened: !!(d && (d.open || d.hasAttribute('open'))), big: document.documentElement.classList.contains('big-text'), now: fs('#carNow287'), hint: fs('.car-hint') };
    });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    return r;
  };
  const big = await run(true);
  const normal = await run(false);
  console.log('MEASURED ' + JSON.stringify({ big, normal }));
  const problems = [];
  if (!big.opened || !normal.opened) problems.push('the car dialog did not open');
  if (!big.big) problems.push('big-text mode is not on');
  if (big.hint !== null && normal.hint !== null && big.hint <= normal.hint) problems.push('the car hint did not grow either (' + big.hint + ' against ' + normal.hint + '), so this test is not measuring the mode');
  if (big.now !== null && big.now <= normal.now) problems.push('the now-playing line is ' + big.now + 'px in big-text mode against ' + normal.now + 'px normally, so it ignores the setting while the hint next to it grows');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3536: the car now-playing line follows big-text mode');
});
