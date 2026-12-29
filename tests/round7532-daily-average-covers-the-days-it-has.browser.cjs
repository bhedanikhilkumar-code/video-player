const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // An install 200 days old: the app keeps 100 days of day totals, so the sum covers 9 days of
  // watching while the first tracked day is 200 days back. Three hours on each of three days.
  const days = { [ago(8)]: 10800, [ago(4)]: 10800, [ago(1)]: 10800 };
  const run = async (firstDay) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { total: 32400, plays: 9, firstDay, videos: { dQw4w9WgXcQ: { secs: 32400, plays: 9, title: 'Test video' } }, days, hours: { 21: 32400 } });
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => ((document.getElementById('statsAvg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  };

  // Round 7532: the daily average divided the day totals it still had by every day since the first
  // tracked one, so an install past the 100 day cap read a fraction of its real daily average.
  // Round 7535 tightened the span to the days the device actually keeps, and round 7580 finished the
  // job the other way round: the figure is stats.total, which is never pruned, over the first-day-to
  // today span, so both halves of the division come from the same window and multiply back to the
  // total line above.
  const old = await run(ago(200));
  console.log('200-day-old install average line: "' + old + '"');
  const dayCount = Number((/·\s*(\d+)\s*days?/.exec(old) || [])[1]);
  assert.ok(dayCount > 0, 'the line names the days it divides by, got ' + JSON.stringify(old));
  assert.equal(dayCount, 201, 'the day count runs from the first tracked day to today, got ' + JSON.stringify(old));
  const toMin = (t) => { const h = /(\d+)\s*hr/.exec(t), m = /(\d+)\s*min/.exec(t); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0); };
  const mins = toMin(old);
  assert.ok(mins >= 2 && mins <= 4, 'nine hours over 201 days averages about three minutes a day, got ' + JSON.stringify(old));

  // A fresh install keeps the old answer: the span still runs from the first tracked day.
  const fresh = await run(ago(8));
  console.log('nine-day-old install average line: "' + fresh + '"');
  const freshDays = Number((/·\s*(\d+)\s*days?/.exec(fresh) || [])[1]);
  assert.equal(freshDays, 9, 'a first day inside the kept window still spans first day to today, got ' + JSON.stringify(fresh));
  const freshMins = toMin(fresh);
  assert.ok(freshMins >= 55 && freshMins <= 60, 'three 3 hr days over nine days average an hour a day, got ' + JSON.stringify(fresh));
});
