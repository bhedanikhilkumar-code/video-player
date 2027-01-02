// Round 9937: the day watching began is a day that happened.
//
// A device whose clock ran ahead stamped stats.firstDay with a future date and left it behind when the clock was set back.
// The day map was cleaned of a future day by rounds 9934-9936, but firstDay was not: the daily average reads its span from
// it, so the card named a day that has not happened - "Daily average: 30 min . 2 days since 20 Dec 2026" on the 16th.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (futureFirstDay) => p.evaluate((f) => {
    const d = (n) => { const x = new Date(); x.setHours(0,0,0,0); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth()+1).padStart(2,'0') + '-' + String(x.getDate()).padStart(2,'0'); };
    const days = {}; days[d(-1)] = 2400; days[d(0)] = 1200;
    const stats = { total: 3600, plays: 4, videos: { a: { secs: 1200, plays: 2, title: 'A' }, b: { secs: 2400, plays: 2, title: 'B' } }, days: days, hours: { 20: 3600 } };
    stats.firstDay = f ? d(4) : d(-1);
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(stats));
  }, futureFirstDay);
  const read = () => p.evaluate(() => {
    const g = (id) => { const e = document.getElementById(id); return e ? ((e.hidden ? 'HIDDEN:' : '') + (e.textContent || '').replace(/\s+/g, ' ').trim()) : 'missing'; };
    return { avg: g('statsAvg'), since: g('statsSince'), best: g('statsBest') };
  });

  await seed(false);
  await boot();
  await p.waitForTimeout(1000);
  const clean = await read();
  assert.match(clean.avg, /Daily average/, 'the control names its span: ' + JSON.stringify(clean.avg));

  await seed(true);
  await boot();
  await p.waitForTimeout(1000);
  const future = await read();
  assert.equal(future.avg, clean.avg, 'the daily average does not name a day that has not happened: ' + JSON.stringify(future.avg) + ' vs ' + JSON.stringify(clean.avg));
  assert.equal(future.since, clean.since, 'nor does the watching-since line: ' + JSON.stringify(future.since) + ' vs ' + JSON.stringify(clean.since));

  assert.deepEqual(errors, []);
  console.log('PASS the day watching began is a day that happened');
}).catch(e => { console.error(e); process.exitCode = 1; });
