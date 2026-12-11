/* Round 3561: the strip is the dock's seek control, and the app holds 24px as the smallest pointer target
   it allows (bigger tap targets takes chips to 52). The strip was 20px in every mode - the mode built to
   enlarge targets did not touch it. This measures the strip's real band with bigger tap targets on and off,
   and holds the cost: the dock may grow 4px in that mode only, and no other mode changes. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  async function run(bigTap) {
    await p.setViewportSize({ width: 844, height: 390 });
    await p.evaluate((bt) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigTap: bt })); }, bigTap);
    await p.goto('http://localhost:8538/?cb=bt' + Number(bigTap), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.fill('#linkInput', 'dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForTimeout(1500);
    let mini = false;
    for (let i = 0; i < 30; i++) { await p.evaluate(() => window.scrollBy(0, 400)); await p.waitForTimeout(100); mini = await p.evaluate(() => !!document.querySelector('#playerDock.is-mini')); if (mini) break; }
    if (!mini) return null;
    await p.waitForTimeout(900);
    return p.evaluate(() => {
      const dock = document.querySelector('#playerDock').getBoundingClientRect();
      const bar = document.querySelector('#miniBar').getBoundingClientRect();
      const cx = Math.round(bar.left + bar.width / 2);
      let best = 0, run = 0, prev = null;
      for (let y = Math.round(bar.top) - 10; y <= Math.round(bar.bottom) + 10; y++) {
        const el = document.elementFromPoint(cx, y);
        const hit = el && (el.id === 'miniBar' || el.closest('#miniBar'));
        if (hit) { run = (prev === y - 1) ? run + 1 : 1; if (run > best) best = run; } else run = 0;
        prev = y;
      }
      const btns = [...document.querySelectorAll('#miniTools button')].filter((b) => b.offsetWidth).map((b) => Math.round(b.getBoundingClientRect().height));
      return { bigTap: document.documentElement.classList.contains('big-tap'), band: best, barH: Math.round(bar.height), dockH: Math.round(dock.height), minBtn: btns.length ? Math.min.apply(null, btns) : 0 };
    });
  }
  const off = await run(false), on = await run(true);
  console.log('TAP ' + JSON.stringify({ off, on }));
  if (!off || !on) { console.log('FAIL the mini dock never opened'); process.exitCode = 1; return; }
  const problems = [];
  if (off.bigTap !== false || on.bigTap !== true) problems.push('the mode did not apply as asked');
  if (off.band < 20) problems.push('without the mode the strip is ' + off.band + 'px, it should stay 20');
  if (on.band < 24) problems.push('with bigger tap targets on the strip is still ' + on.band + 'px, under the 24px the app holds elsewhere');
  if (on.dockH - off.dockH > 4) problems.push('the dock grew ' + (on.dockH - off.dockH) + 'px in that mode, budget is 4');
  if (on.minBtn < 44) problems.push('a control in the row is ' + on.minBtn + 'px with the mode on');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3561: bigger tap targets take the strip from ' + off.band + ' to ' + on.band + 'px, dock ' + off.dockH + ' -> ' + on.dockH + 'px');
});
