/* Round 3535: the typed loop A/B fields carry an inline min-height:40px, which beats the
   bigger-tap rule (min-height 52px for every text input). They are the only controls in the
   app that ignore the mode. Default size must not move. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const run = async (bigTap) => {
    await p.evaluate((bigTap) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigTap })); }, bigTap);
    await p.goto('http://localhost:8538/?cb=lt' + (bigTap ? '1' : '0'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1700);
    return p.evaluate(() => {
      const h = (id) => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.height); };
      const other = [...document.querySelectorAll('input[type=text]')].filter((e) => e.id !== 'lpLoopAT' && e.id !== 'lpLoopBT' && e.offsetHeight)[0];
      return { on: document.documentElement.classList.contains('big-tap'), a: h('lpLoopAT'), b: h('lpLoopBT'), otherInput: other ? Math.round(other.getBoundingClientRect().height) : null };
    });
  };
  const big = await run(true);
  const normal = await run(false);
  console.log('MEASURED ' + JSON.stringify({ big, normal }));
  const problems = [];
  if (!big.on) problems.push('big-tap mode is not on');
  if (big.a === null || big.b === null) problems.push('the typed loop fields are not in the page');
  if (big.a !== null && big.a < 52) problems.push('loop start field is ' + big.a + 'px in big-tap mode while other inputs are ' + big.otherInput + 'px');
  if (big.b !== null && big.b < 52) problems.push('loop end field is ' + big.b + 'px in big-tap mode');
  if (normal.a !== 42) problems.push('the default loop start field changed to ' + normal.a + 'px');
  if (normal.b !== 42) problems.push('the default loop end field changed to ' + normal.b + 'px');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3535: the typed loop fields follow bigger tap targets, and their default size is unchanged');
});
