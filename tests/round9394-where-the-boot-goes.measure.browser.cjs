// Round 9394: before changing anything, break the boot into where it goes. Unthrottled, on this box: script download
// and parse, DOM construction (element count over time), the painter set, first layout, and the gaps between them.
const RATE = Number(process.env.VP_RATE || 1);
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  const client = await p.context().newCDPSession(p);
  if (RATE > 1) await client.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  // record the page's own timeline from the first byte: long tasks, element count samples, and the app's ready flag
  await p.addInitScript(() => {
    window.__prof9394 = { long: [], counts: [], readyAt: null, nav: null };
    try {
      new PerformanceObserver((list) => { list.getEntries().forEach(e => window.__prof9394.long.push({ start: Math.round(e.startTime), dur: Math.round(e.duration) })); }).observe({ entryTypes: ['longtask'] });
    } catch (e) {}
    const t0 = performance.now();
    const sample = () => {
      window.__prof9394.counts.push({ at: Math.round(performance.now()), n: document.getElementsByTagName('*').length });
      if (performance.now() - t0 < 30000) setTimeout(sample, 50);
    };
    setTimeout(sample, 0);
    const wait = () => { if (window.__vpMainOk325) { window.__prof9394.readyAt = Math.round(performance.now()); return; } requestAnimationFrame(wait); };
    requestAnimationFrame(wait);
  });
  const t0 = Date.now();
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 180000 });
  const bootMs = Date.now() - t0;
  await p.waitForTimeout(1500);
  const prof = await p.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const res = performance.getEntriesByType('resource').filter(r => /app-[1-5]\.|index\.html/.test(r.name)).map(r => ({ f: r.name.split('/').pop(), start: Math.round(r.startTime), dur: Math.round(r.duration), size: r.transferSize }));
    return {
      readyAt: window.__prof9394.readyAt,
      long: window.__prof9394.long,
      counts: window.__prof9394.counts.filter((c, i, a) => i === 0 || c.n !== a[i - 1].n),
      nav: { domInteractive: Math.round(nav.domInteractive || 0), dcl: Math.round(nav.domContentLoadedEventEnd || 0), load: Math.round(nav.loadEventEnd || 0), responseEnd: Math.round(nav.responseEnd || 0) },
      res: res
    };
  });
  const longTotal = prof.long.reduce((a, b) => a + b.dur, 0);
  const biggest = prof.long.slice().sort((a, b) => b.dur - a.dur).slice(0, 6);
  console.log('PROFILE ' + JSON.stringify({ rate: RATE, bootMs: bootMs, readyAt: prof.readyAt, nav: prof.nav, longTasks: prof.long.length, longTotalMs: longTotal, biggest: biggest, res: prof.res, counts: prof.counts.slice(0, 14) }));
  if (RATE > 1) await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  process.exit(0);
}).catch(e => { console.error(e); process.exitCode = 1; });
