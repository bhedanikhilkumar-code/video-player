const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const at = (off) => dk(new Date(Date.now() - off * 86400000));
  const now = new Date();
  const dow = (now.getDay() + 6) % 7; // 0 = Monday
  // Round 9612: the fixture is the same shape at six hours a day instead of one, so the weekly goal is
  // exceeded on every day of the week rather than only from Friday on. At one hour a day the week total
  // was 3600 s on a Monday against an 18000 s goal - 20% - and the over-goal premise this test is built
  // on was false four days out of seven, which made it a red that lied four days a week. Six hours a day
  // is 21600 s on Monday, 120% of the goal, capped at 100 on every weekday.
  const days = {};
  // This calendar week, Monday up to today.
  for (let i = 0; i <= dow; i++) days[at(i)] = 21600;
  // The tail of last week, which a rolling seven day window would also count.
  for (let i = dow + 1; i < 7; i++) days[at(i)] = 21600;
  // The same stretch of last week as this week so far: half an hour a day.
  for (let i = 7; i <= dow + 7; i++) days[at(i)] = 1800;
  const weekTotal = 21600 * (dow + 1);      // Monday..today of this week
  const lastWeekTotal = 1800 * (dow + 1);   // the same weekdays last week
  const rollingTotal = 21600 * 7;           // what a rolling seven day window adds up to
  const total = Object.values(days).reduce((a, b) => a + b, 0);

  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, weekGoalMin: 300 }));
  }, { st: { total, plays: 9, videos: { dQw4w9WgXcQ: { secs: total, plays: 9, title: 'Test video' } }, days, hours: { 20: total } } });
  await boot();
  const t = await p.evaluate(() => ({
    week: (document.getElementById('statsWeek') || {}).textContent || '',
    wgoal: (document.getElementById('wgoalStatus') || {}).textContent || ''
  }));

  const fmt = (s) => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h > 0 ? h + ' hr' + (m ? ' ' + m + ' min' : '') : m + ' min'; };
  assert.match(t.week, new RegExp('This week: ' + fmt(weekTotal).replace(' ', '\\s')), 'the week line counts Monday up to today (' + fmt(weekTotal) + '), got "' + t.week + '"');
  // Round 9612: on Sunday this calendar week IS the last seven days, so the two windows hold the same
  // days and the calendar rule cannot be told apart from a rolling one - the assertion above still holds
  // and is the one that carries the day. Every other day the two windows differ and the line must follow
  // the calendar.
  if (dow < 6) {
    assert.ok(!t.week.includes(fmt(rollingTotal)), 'the week line does not count a rolling seven days (' + fmt(rollingTotal) + '), got "' + t.week + '"');
  } else {
    assert.match(t.week, new RegExp('This week: ' + fmt(weekTotal).replace(' ', '\\s')), 'on a Sunday the week line still counts Monday to today, which is the last seven days, got "' + t.week + '"');
  }
  const pct = Math.round((weekTotal - lastWeekTotal) / lastWeekTotal * 100);
  assert.match(t.week, new RegExp('\\b' + pct + '% more than last week'), 'last week is compared over the same weekdays, so ' + pct + '% more, got "' + t.week + '"');
  const wpct = Math.round(weekTotal / 18000 * 100);
  assert.match(t.wgoal, new RegExp('This week: ' + fmt(weekTotal).replace(' ', '\\s') + ' / 5 hr \\(', 'i') , 'the weekly goal counts the same calendar week, got "' + t.wgoal + '"');
  // Round 8509: this line expected the raw 120%, which round 3420 had already replaced with a
  // percentage that stops at 100 - the same rule the daily goal line follows - so the test has been
  // red on main since then and nobody read it. The percentage is the capped one now, and the time
  // beside it is still the whole calendar week, which is what the line above pins.
  const wpctShown = Math.min(100, wpct);
  assert.match(t.wgoal, new RegExp('\\(' + wpctShown + '%\\)'), 'the weekly goal percentage stops at 100 while the time keeps the whole week, got "' + t.wgoal + '"');
  assert.ok(wpct > 100, 'this seed is over the goal, so the cap is what is being tested, got ' + wpct);

  console.log('PASS This week means Monday up to today, compared with the same days last week');
});
