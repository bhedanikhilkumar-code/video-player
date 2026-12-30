// Round 9934: a day that has not happened has no watching, on every figure the card shows.
//
// A device whose clock ran ahead stamps a future day. Measured on the base with a day four days ahead holding 100 s:
// "This week" and the daily average's span excluded it, but "This month" counted it ("1 hr 2 min" where the month held
// 1 hr) and the weekend/weekday split counted it as a weekend day ("weekends 1 min/day (1 day)" when the only weekend
// day was next Sunday). The card describes what has happened, so the day is dropped once, where the days are read.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (withFuture) => p.evaluate((f) => {
    const d = (n) => { const x = new Date(); x.setHours(0,0,0,0); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth()+1).padStart(2,'0') + '-' + String(x.getDate()).padStart(2,'0'); };
    const days = {}; days[d(-1)] = 60; days[d(0)] = 3600;
    if (f) days[d(4)] = 100;
    const stats = { total: f ? 3760 : 3660, plays: f ? 3 : 2, videos: { a: 60, b: 3600 }, days: days, hours: {} };
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(stats));
  }, withFuture);
  const read = () => p.evaluate(() => {
    const g = (id) => ((document.getElementById(id) || {}).textContent || '').replace(/\s+/g, ' ').trim();
    return { month: g('statsMonth'), week: g('statsWeek'), avg: g('statsAvg'), wend: g('statsWend'), since: g('statsSince') };
  });

  // The control: without the future day the card reads 1 hr for the month.
  await seed(false);
  await boot();
  await p.waitForTimeout(1000);
  const clean = await read();
  assert.match(clean.month, /This month: 1 hr 1 min/, 'the control month is 61 min: ' + JSON.stringify(clean.month));

  // With the future day, every figure must read the same as the control.
  await seed(true);
  await boot();
  await p.waitForTimeout(1000);
  const withFuture = await read();
  assert.equal(withFuture.month, clean.month, 'the month does not count a day that has not happened: ' + JSON.stringify(withFuture.month));
  assert.equal(withFuture.week, clean.week, 'nor does the week: ' + JSON.stringify(withFuture.week));
  assert.equal(withFuture.avg, clean.avg, 'nor the daily average or its span: ' + JSON.stringify(withFuture.avg));
  assert.doesNotMatch(withFuture.wend, /weekends 1 min\/day \(1 day\)/, 'and the weekend split does not read a day that has not happened as a weekend day: ' + JSON.stringify(withFuture.wend));

  assert.deepEqual(errors, []);
  console.log('PASS a day that has not happened is counted by no figure on the stats card');
}).catch(e => { console.error(e); process.exitCode = 1; });
