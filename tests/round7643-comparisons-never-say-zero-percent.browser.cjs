const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const read = (id) => p.evaluate(async (id) => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const e = document.getElementById(id);
    return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)';
  }, id);
  const seed = (days, firstDay) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 36060, plays: 4, firstDay: s.firstDay, videos: { aaaaaaaaaaa: { secs: 36060, plays: 4, title: 'A' } }, days: s.days, hours: { 20: 36060 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { days, firstDay });

  await p.clock.install({ time: new Date('2027-05-16T12:00:00Z') });
  await p.setViewportSize({ width: 390, height: 1200 });

  // This week is a minute ahead of the same weekdays last week: 5 hr 1 min against 5 hr.
  await p.evaluate(() => {
    const dk2 = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const dow = (new Date().getDay() + 6) % 7;
    const back = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
    const days = {}; days[dk2(back(dow))] = 18060; days[dk2(back(dow + 7))] = 18000;
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 36060, plays: 4, firstDay: dk2(back(dow + 7)), videos: { aaaaaaaaaaa: { secs: 36060, plays: 4, title: 'A' } }, days, hours: { 20: 36060 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await boot();
  const week = await read('statsWeek');
  // Round 7643: the two printed weeks differ, so "0% more than last week" reads as no change over
  // a gap the card shows. Under one percent says "<1%", the words the share rows and the finish
  // rate already use for a figure that rounds to nothing.
  assert.match(week, /5 hr 1 min/, 'this week prints its own figure, got ' + JSON.stringify(week));
  assert.ok(!/0% more than last week/.test(week), 'the week comparison never claims 0%, got ' + JSON.stringify(week));
  assert.match(week, /<1% more than last week/, 'the week says under one percent, got ' + JSON.stringify(week));

  // The same gap on the month line: this month 5 hr 1 min, the same days of last month 5 hr.
  await seed({ '2027-05-05': 18060, '2027-04-05': 18000 }, '2027-05-01');
  await boot();
  const month = await read('statsMonthCmp');
  assert.ok(!/Vs last month: \+?0%/.test(month), 'the month comparison never claims 0%, got ' + JSON.stringify(month));
  assert.match(month, /Vs last month: \+<1%/, 'the month says under one percent, got ' + JSON.stringify(month));
});
