const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // A four month old install: day totals older than 100 days are pruned, stats.total is not.
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const days = { '2027-02-02': 36000, '2027-02-10': 18000, '2027-03-05': 9000, '2027-04-20': 6000, '2027-05-14': 3000 };
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 5, firstDay: '2027-02-02', videos: { aaaaaaaaaaa: { secs: s.total, plays: 5, title: 'A' } }, days: s.days, hours: { 21: s.total } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { days, total: 72000 });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(300);
  const out = await p.evaluate(() => ({
    total: ((document.getElementById('statsTotal') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    avg: ((document.getElementById('statsAvg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  }));

  // Round 7580: the average divided the day totals still on the device by every day since the first
  // tracked one, so the two halves of the division came from different windows - "2 hr watched" at
  // the top of the card and "36 sec a day" below it, which multiplies back to an hour, not two.
  assert.match(out.total, /^20 hr watched/, 'sanity: the card total is the whole twenty hours, got ' + JSON.stringify(out.total));
  const spanDays = Number((/·\s*(\d+)\s*days?/.exec(out.avg) || [])[1]);
  assert.equal(spanDays, 103, 'the span runs from the first tracked day to today, got ' + JSON.stringify(out.avg));
  const mins = Number((/(\d+)\s*min/.exec(out.avg) || [])[1] || 0), secs = Number((/(\d+)\s*sec/.exec(out.avg) || [])[1] || 0);
  const perDay = mins * 60 + secs;
  assert.ok(perDay >= 600 && perDay <= 780, 'twenty hours over 103 days is about eleven minutes a day, got ' + JSON.stringify(out.avg));
  assert.ok(Math.abs(perDay * spanDays - 72000) < 72000 * 0.06, 'the figure and the day count multiply back to the total above it, got ' + JSON.stringify(out.avg));
});
