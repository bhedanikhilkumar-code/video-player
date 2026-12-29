// Round 9936: the hour and the play carry the day they happened on.
//
// 9934 and 9935 dropped a future day from the days, the total and the per-video seconds, but stats.hours and stats.plays
// had no date either: a day that has not happened still shaped "When you watch" and still counted in "N YouTube plays",
// and the per-play average divided by it. The card describes what has happened, so the day takes its own hours and plays
// with it, the same way it takes its own video seconds.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (withFuture) => p.evaluate((f) => {
    const d = (n) => { const x = new Date(); x.setHours(0,0,0,0); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth()+1).padStart(2,'0') + '-' + String(x.getDate()).padStart(2,'0'); };
    const days = {}; days[d(-1)] = 2400; days[d(0)] = 1200;
    const videos = { a: { secs: 1200, plays: 2, title: 'A' }, b: { secs: 2400, plays: 2, title: 'B' } };
    const hours = { 20: 3600 };
    const stats = { total: 3600, plays: 4, videos: videos, days: days, hours: hours };
    if (f) {
      days[d(4)] = 3600;                 // a day that has not happened: one hour at 9am, two plays, all on video b
      hours[9] = 3600;
      videos.b.secs = 2400 + 3600;
      videos.b.plays = 2 + 2;
      stats.total = 3600 + 3600;
      stats.plays = 4 + 2;
      stats.vday = { [d(4)]: { b: { secs: 3600, plays: 2 } } };
      stats.hday = { [d(4)]: { 9: 3600 } };
    }
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(stats));
  }, withFuture);
  const read = () => p.evaluate(() => {
    const g = (id) => { const e = document.getElementById(id); return e ? ((e.hidden ? 'HIDDEN:' : '') + (e.textContent || '').replace(/\s+/g, ' ').trim()) : 'missing'; };
    const rows = Array.prototype.map.call(document.querySelectorAll('#statsList .stats-li-nums'), (n) => (n.textContent || '').replace(/\s+/g, ' ').trim());
    return { total: g('statsTotal'), perPlay: g('statsPerPlay'), hoursSum: g('statsHoursSum'), peak: g('statsPeakHour'), rows: rows };
  });

  await seed(false);
  await boot();
  await p.waitForTimeout(1000);
  const clean = await read();

  await seed(true);
  await boot();
  await p.waitForTimeout(1000);
  const withFuture = await read();

  assert.equal(withFuture.total, clean.total, 'the play count on the totals line does not count a day that has not happened: ' + JSON.stringify(withFuture.total) + ' vs ' + JSON.stringify(clean.total));
  assert.equal(withFuture.perPlay, clean.perPlay, 'nor does the per-play average divide by it: ' + JSON.stringify(withFuture.perPlay) + ' vs ' + JSON.stringify(clean.perPlay));
  assert.equal(withFuture.hoursSum, clean.hoursSum, 'the when-you-watch summary does not describe a day that has not happened: ' + JSON.stringify(withFuture.hoursSum) + ' vs ' + JSON.stringify(clean.hoursSum));
  assert.equal(withFuture.peak, clean.peak, 'nor does the peak hour: ' + JSON.stringify(withFuture.peak) + ' vs ' + JSON.stringify(clean.peak));
  assert.deepEqual(withFuture.rows, clean.rows, 'nor do the per-video rows, plays included: ' + JSON.stringify(withFuture.rows) + ' vs ' + JSON.stringify(clean.rows));

  assert.deepEqual(errors, []);
  console.log('PASS the hour and the play carry the day they happened on');
}).catch(e => { console.error(e); process.exitCode = 1; });
