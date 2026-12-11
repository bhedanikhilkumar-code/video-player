/* Round 3533: big-text mode raises every control label in the app to 16px, but the
   floating sleep pill kept its 12-13px text. The pill is a thumb target that sits on
   top of the player, so it is exactly the text that must grow. Default mode is
   untouched: the pill's default sizes are asserted unchanged here. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const run = async (bigText) => {
    await p.evaluate((bigText) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigText })); }, bigText);
    await p.goto('http://localhost:8538/?cb=pillbt' + (bigText ? '1' : '0'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1600);
    await p.evaluate(() => {
      const m = document.getElementById('sleepMinutes');
      m.value = '5'; m.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('sleepStart').click();
    });
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const fs = (id) => parseFloat(getComputedStyle(document.getElementById(id)).fontSize);
      return { on: document.documentElement.classList.contains('big-text'), go: fs('sleepPillGo'), plus: fs('sleepPillPlus'), off: fs('sleepPillOff'), chip: (() => { const c = document.querySelector('#lpCtl .chip, .chip'); return c ? parseFloat(getComputedStyle(c).fontSize) : null; })() };
    });
  };
  const big = await run(true);
  const normal = await run(false);
  console.log('MEASURED ' + JSON.stringify({ big, normal }));
  const problems = [];
  if (!big.on) problems.push('big-text mode is not on');
  if (big.go < 16) problems.push('the pill countdown is ' + big.go + 'px in big-text mode, while a chip is ' + big.chip + 'px');
  if (big.plus < 16) problems.push('the pill +10 label is ' + big.plus + 'px in big-text mode');
  if (big.off < 16) problems.push('the pill stop glyph is ' + big.off + 'px in big-text mode');
  if (normal.go !== 13) problems.push('the default pill countdown changed to ' + normal.go + 'px');
  if (normal.plus !== 12) problems.push('the default +10 label changed to ' + normal.plus + 'px');
  if (normal.off !== 12) problems.push('the default stop glyph changed to ' + normal.off + 'px');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3533: the sleep pill follows big-text mode, and its default sizes are unchanged');
});
