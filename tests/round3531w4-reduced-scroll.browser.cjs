/* Round 3531: six scroll-into-view calls ask for smooth motion without checking
   prefers-reduced-motion, so a reader who asked for less motion still gets an
   animated jump. The mini-player back button is the shortest path to one of them. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=red3531', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1700);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  const pref = await p.evaluate(() => ({ mq: matchMedia('(prefers-reduced-motion: reduce)').matches, fn: typeof window.vpReducedMotion === 'function' ? window.vpReducedMotion() : null }));
  const run = await p.evaluate(() => new Promise((res) => {
    const btn = document.getElementById('miniBack');
    if (!btn) return res({ err: 'no mini back button' });
    window.scrollTo(0, document.documentElement.scrollHeight);
    const startY = Math.round(window.scrollY);
    const seen = []; let n = 0;
    btn.click();
    const step = () => {
      seen.push(Math.round(window.scrollY));
      if (++n < 16) requestAnimationFrame(step); else res({ startY, seen, distinct: new Set(seen).size, finalY: seen[seen.length - 1], settle: seen.indexOf(seen[seen.length - 1]) });
    };
    requestAnimationFrame(step);
  }));
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  const normal = await p.evaluate(() => new Promise((res) => {
    const btn = document.getElementById('miniBack');
    window.scrollTo(0, document.documentElement.scrollHeight);
    const startY = Math.round(window.scrollY);
    const seen = []; let n = 0;
    btn.click();
    const step = () => {
      seen.push(Math.round(window.scrollY));
      if (++n < 16) requestAnimationFrame(step); else res({ startY, seen, finalY: seen[seen.length - 1], settle: seen.indexOf(seen[seen.length - 1]) });
    };
    requestAnimationFrame(step);
  }));
  console.log('MEASURED ' + JSON.stringify({ pref, run, normal }));
  const problems = [];
  if (!pref.mq || pref.fn !== true) problems.push('the reduced-motion preference is not in force (' + JSON.stringify(pref) + ')');
  if (run.err) problems.push('could not reach the mini back path: ' + run.err);
  if (!run.err) {
    if (run.finalY === run.startY) problems.push('nothing scrolled, so the jump was not measured');
    if (run.settle > 2) problems.push('the jump kept moving for ' + run.settle + ' frames under reduced motion (' + run.seen.join(',') + ')');
  }
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  if (normal.finalY === normal.startY) problems.push('the same jump no longer scrolls at all with normal motion');
  if (normal.settle <= 2) problems.push('the jump no longer animates for readers who allow motion (settled at frame ' + normal.settle + ')');
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3531: with reduced motion the mini-player jump lands in one frame, and it still animates when motion is allowed');
});
