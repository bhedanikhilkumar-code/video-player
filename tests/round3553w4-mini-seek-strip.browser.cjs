/* Round 3553: the docked mini player's progress line was 5px of real tap height. This measures the strip
   the way a finger finds it: elementFromPoint in 1px steps down the line's centre, counting the contiguous
   band that lands on the line. It also holds the budget: the dock may grow 15px in mini mode, the frame
   keeps its height, and every control in the row keeps 44px. Measured after the entrance settles. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 844, height: 390 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=seek3553', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.fill('#linkInput', 'dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(1500);
  let mini = false;
  for (let i = 0; i < 30; i++) {
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(100);
    mini = await p.evaluate(() => !!document.querySelector('#playerDock.is-mini'));
    if (mini) break;
  }
  if (!mini) { console.log('FAIL the mini dock never opened'); process.exitCode = 1; return; }
  await p.waitForTimeout(900); // the dock scales in from 94%; measure after it settles
  const m = await p.evaluate(() => {
    const dock = document.querySelector('#playerDock');
    const bar = document.querySelector('#miniBar');
    const frame = document.querySelector('#frameBox');
    const r = bar.getBoundingClientRect();
    const cx = Math.round(r.left + r.width / 2);
    const top = Math.round(r.top), bottom = Math.round(r.bottom);
    const band = [];
    for (let y = top - 20; y <= bottom + 20; y++) {
      const el = document.elementFromPoint(cx, y);
      if (el && (el.id === 'miniBar' || el.closest('#miniBar'))) band.push(y);
    }
    let best = 0, run = 0, prev = null;
    for (const y of band) { run = (prev !== null && y === prev + 1) ? run + 1 : 1; if (run > best) best = run; prev = y; }
    const btns = [...document.querySelectorAll('#miniTools button')].filter((b) => b.offsetWidth).map((b) => Math.round(b.getBoundingClientRect().height));
    return { dockH: Math.round(dock.getBoundingClientRect().height), frameH: Math.round(frame.getBoundingClientRect().height),
      barH: Math.round(r.height), band: best, bandTop: band.length ? band[0] : null, bandBottom: band.length ? band[band.length - 1] : null,
      minBtn: btns.length ? Math.min.apply(null, btns) : 0, btns: btns.length };
  });
  console.log('MEASURED ' + JSON.stringify(m));
  const problems = [];
  if (m.band < 20) problems.push('the line is only ' + m.band + 'px of real tap height (want 20+)');
  if (m.dockH > 316) problems.push('the dock grew to ' + m.dockH + 'px, budget is 316 (301 + 15)');
  if (m.frameH < 150) problems.push('the frame shrank to ' + m.frameH + 'px, it must keep 150');
  if (m.minBtn < 44) problems.push('a mini dock control is ' + m.minBtn + 'px tall, every control keeps 44');
  if (m.btns < 10) problems.push('only ' + m.btns + ' controls found to check');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3553: the mini seek line is ' + m.band + 'px of real tap height, dock ' + m.dockH + 'px, frame ' + m.frameH + 'px, smallest control ' + m.minBtn + 'px');
});
