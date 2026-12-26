/* Round 8531: three percentages were computed from the rounded figures printed beside them.

   Rounds 3431, 7519 and 7643 each rounded the figures before comparing them, so a percentage could
   never describe a gap the two printed figures did not show. That rule reads well and it hides real
   gaps: a weekday average of 1770 s and a weekend average of 1829 s both print "30 min/day", and the
   line called a 3% difference "about the same"; a month at 1770 s against last month's 1829 s printed
   "+0%". The rule now is the one the goal lines took in 8528 and 8529: the figure printed is the one
   that reads well, the one compared is the raw seconds, and a gap too small for a whole percent still
   says which way it went ("<1%") instead of claiming there was none.

   Nothing here is claimed as reached, which is why this round is small - not a reason to leave the
   three lines disagreeing with the four surfaces 8528 and 8529 already moved. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  await p.clock.install({ time: new Date(at) });

  const boot = async (days) => {
    const total = Object.keys(days).reduce((a, k) => a + days[k], 0);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 6, firstDay: a.firstDay, videos: { dQw4w9WgXcQ: { secs: a.total, plays: 6, title: 'Alpha' } }, days: a.days, hours: { 20: a.total } }));
    }, { days, total, firstDay: Object.keys(days).sort()[0] });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
      return { wend: g('statsWend'), month: g('statsMonthCmp'), week: g('statsWeek') };
    });
  };

  // 1770 s on a weekday and 1829 s on the weekend: both print 30 min/day, and the weekend is 3% ahead.
  const wend = await boot({ '2027-05-10': 1770, '2027-05-15': 1829 });
  assert.ok(/\+3%/.test(wend.wend), 'a 3% gap between two averages that print the same minute was called nothing: ' + wend.wend);
  assert.ok(/weekends 30 min\/day/.test(wend.wend) && /weekdays 30 min\/day/.test(wend.wend), 'both sides should still print 30 min/day: ' + wend.wend);

  // This month 1770 s over the 1st-15th against last month's 1829 s over the same days.
  const monthDays = {};
  for (let d = 1; d <= 15; d++) monthDays['2027-05-' + String(d).padStart(2, '0')] = d === 15 ? 1770 - 14 * 100 : 100;
  for (let d = 1; d <= 15; d++) monthDays['2027-04-' + String(d).padStart(2, '0')] = d === 15 ? 1829 - 14 * 100 : 100;
  const month = await boot(monthDays);
  assert.ok(/Vs last month: -3%/.test(month.month), 'a month 3% behind printed as no change: ' + month.month);

  // This week 1770 s against last week's 1829 s.
  const weekDays = {};
  for (let d = 10; d <= 15; d++) weekDays['2027-05-' + d] = d === 15 ? 1770 - 5 * 100 : 100;
  for (let d = 3; d <= 8; d++) weekDays['2027-05-0' + d] = d === 8 ? 1829 - 5 * 100 : 100;
  const week = await boot(weekDays);
  assert.ok(/3% less than last week/.test(week.week), 'a week 3% behind printed as no change: ' + week.week);

  console.log('PCT ' + JSON.stringify({ wend: wend.wend, month: month.month, week: week.week }));
  console.log('PASS 8531: the weekend, month and week percentages come from the raw seconds while their figures stay rounded for reading');
});
