const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  const monthDay = (back) => { const n = new Date(); return dk(new Date(n.getFullYear(), n.getMonth() - back, 5)); };
  const run = async (days) => {
    await p.evaluate((s) => {
      const total = Object.values(s.days).reduce((a, b) => a + b, 0);
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: total, plays: 4, firstDay: Object.keys(s.days).sort()[0], videos: { aaaaaaaaaaa: { secs: total, plays: 4, title: 'A' } }, days: s.days, hours: { 21: total } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { days });
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => {
      const o = {};
      ['statsMonth', 'statsMonthCmp', 'statsWeek'].forEach((id) => { const e = document.getElementById(id); if (e && !e.hidden) o[id] = e.textContent.replace(/\s+/g, ' ').trim(); });
      return o;
    });
  };

  // Round 7519: the month and week comparisons counted raw seconds while the lines print their
  // totals through the app's formatter. 900 s against 895 s printed "15 min" on both sides beside
  // a "+1%", and a week of 899 s against 930 s read "same as last week" with the weeks a whole
  // printed minute apart. A comparison may only describe a gap the figures beside it show.
  const sameMonth = await run({ [monthDay(0)]: 900, [monthDay(1)]: 895 });
  assert.match(sameMonth.statsMonth, /15 min/, 'sanity: this month prints 15 min, got ' + JSON.stringify(sameMonth.statsMonth));
  assert.match(sameMonth.statsMonthCmp, /15 min$/, 'sanity: last month prints 15 min too, got ' + JSON.stringify(sameMonth.statsMonthCmp));
  assert.match(sameMonth.statsMonthCmp, /^Vs last month: 0% /, 'equal printed totals are no change, got ' + JSON.stringify(sameMonth.statsMonthCmp));
  assert.doesNotMatch(sameMonth.statsMonthCmp, /\+0%/, 'and a flat month is not a plus, got ' + JSON.stringify(sameMonth.statsMonthCmp));

  const oneMinuteDown = await run({ [monthDay(0)]: 890, [monthDay(1)]: 930 });
  assert.match(oneMinuteDown.statsMonth, /15 min/, 'sanity: this month prints 15 min, got ' + JSON.stringify(oneMinuteDown.statsMonth));
  assert.match(oneMinuteDown.statsMonthCmp, /16 min$/, 'sanity: last month prints 16 min, got ' + JSON.stringify(oneMinuteDown.statsMonthCmp));
  assert.match(oneMinuteDown.statsMonthCmp, /^Vs last month: -6% /, '15 min against 16 min is 6% less, got ' + JSON.stringify(oneMinuteDown.statsMonthCmp));

  const oneMinuteUp = await run({ [monthDay(0)]: 950, [monthDay(1)]: 900 });
  assert.match(oneMinuteUp.statsMonthCmp, /^Vs last month: \+7% /, '16 min against 15 min is 7% more, got ' + JSON.stringify(oneMinuteUp.statsMonthCmp));

  const clearGap = await run({ [monthDay(0)]: 900, [monthDay(1)]: 720 });
  assert.match(clearGap.statsMonthCmp, /^Vs last month: \+25% /, 'a gap the figures show keeps its percentage, got ' + JSON.stringify(clearGap.statsMonthCmp));

  const thinWeek = await run({ [ago(0)]: 899, [ago(7)]: 930 });
  assert.match(thinWeek.statsWeek, /^This week: 15 min/, 'sanity: this week prints 15 min, got ' + JSON.stringify(thinWeek.statsWeek));
  assert.match(thinWeek.statsWeek, /6% less than last week/, '15 min against last week\'s 16 min is 6% less, got ' + JSON.stringify(thinWeek.statsWeek));
  assert.doesNotMatch(thinWeek.statsWeek, /same as last week/, 'a whole printed minute apart is not the same week, got ' + JSON.stringify(thinWeek.statsWeek));

  const thinWeek2 = await run({ [ago(0)]: 900, [ago(7)]: 955 });
  assert.match(thinWeek2.statsWeek, /6% less than last week/, 'got ' + JSON.stringify(thinWeek2.statsWeek));

  const sameWeek = await run({ [ago(0)]: 890, [ago(7)]: 910 });
  assert.match(sameWeek.statsWeek, /same as last week/, 'two weeks that print the same figure are the same week, got ' + JSON.stringify(sameWeek.statsWeek));
});
