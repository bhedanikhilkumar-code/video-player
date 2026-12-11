/* Round 3532: big-tap mode lifts the sleep pill's +10 and stop chips to 44px but
   leaves the pill's own countdown button at its text height, so the biggest target
   in the pill - the one a thumb aims at - is the smallest. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigTap: true })); });
  await p.goto('http://localhost:8538/?cb=pill3532', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1700);
  const mode = await p.evaluate(() => document.documentElement.classList.contains('big-tap'));
  await p.evaluate(() => {
    const m = document.getElementById('sleepMinutes');
    m.value = '5'; m.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('sleepStart').click();
  });
  await p.waitForTimeout(900);
  const box = await p.evaluate(() => {
    const pill = document.getElementById('sleepPill');
    const of = (id) => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
    return { shown: pill.classList.contains('show'), op: getComputedStyle(pill).opacity, go: of('sleepPillGo'), plus: of('sleepPillPlus'), off: of('sleepPillOff'), goText: (document.getElementById('sleepPillGo') || {}).textContent };
  });
  const fit = await p.evaluate(() => ({ pillH: Math.round(document.getElementById('sleepPill').getBoundingClientRect().height), varH: document.documentElement.style.getPropertyValue('--vp-pill-h') }));
  console.log('MEASURED ' + JSON.stringify({ mode, box, fit }));
  const problems = [];
  if (!mode) problems.push('big-tap mode is not on');
  if (!box.shown || box.op !== '1') problems.push('the sleep pill did not appear after starting a timer');
  for (const k of ['go', 'plus', 'off']) {
    if (!box[k]) { problems.push('the pill has no ' + k + ' button'); continue; }
    if (box[k].h < 44 || box[k].w < 44) problems.push(k + ' is ' + box[k].w + 'x' + box[k].h + ' in big-tap mode, under 44');
  }
  if (fit.varH && fit.varH !== fit.pillH + 'px') problems.push('the pill height variable reads ' + fit.varH + ' while the pill is ' + fit.pillH + 'px, so the toast offset would be wrong');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3532: every sleep pill button clears 44px in big-tap mode');
});
