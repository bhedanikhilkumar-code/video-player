// Round 9603 moved this test's fixtures, not its subject. Round 9043 made every duration line floor its
// minutes, so the pairs this test seeded on a rounding boundary no longer print the same figure - 900 s
// against 895 s printed "15 min" on both sides while the card rounded, and prints "15 min" against
// "14 min" now. The pairs below print the same figure under the floor, and the expectations follow the
// rule the code implements: the month line compares the raw seconds (round 8531) and names a gap too
// small to round in words (round 9603). The subject is untouched: a comparison may only describe a gap
// the figures beside it show, and where it cannot show the size it says which way.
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
  // 900 s and 903 s both floor to "15 min", and the gap between them is a third of a percent.
  const sameMonth = await run({ [monthDay(0)]: 900, [monthDay(1)]: 903 });
  assert.match(sameMonth.statsMonth, /15 min/, 'sanity: this month prints 15 min, got ' + JSON.stringify(sameMonth.statsMonth));
  assert.match(sameMonth.statsMonthCmp, /15 min$/, 'sanity: last month prints 15 min too, got ' + JSON.stringify(sameMonth.statsMonthCmp));
  assert.match(sameMonth.statsMonthCmp, /^Vs last month: <1% less /, 'a gap under a percent says which way in words, got ' + JSON.stringify(sameMonth.statsMonthCmp));
  assert.doesNotMatch(sameMonth.statsMonthCmp, /<1%\s*\+/, 'and the threshold never carries a sign, got ' + JSON.stringify(sameMonth.statsMonthCmp));

  // 900 s against 960 s: 15 min against 16 min, and 6% less on the raw seconds.
  const oneMinuteDown = await run({ [monthDay(0)]: 900, [monthDay(1)]: 960 });
  assert.match(oneMinuteDown.statsMonth, /15 min/, 'sanity: this month prints 15 min, got ' + JSON.stringify(oneMinuteDown.statsMonth));
  assert.match(oneMinuteDown.statsMonthCmp, /16 min$/, 'sanity: last month prints 16 min, got ' + JSON.stringify(oneMinuteDown.statsMonthCmp));
  assert.match(oneMinuteDown.statsMonthCmp, /^Vs last month: -6% /, '15 min against 16 min is 6% less, got ' + JSON.stringify(oneMinuteDown.statsMonthCmp));

  const oneMinuteUp = await run({ [monthDay(0)]: 960, [monthDay(1)]: 900 });
  assert.match(oneMinuteUp.statsMonthCmp, /^Vs last month: \+7% /, '16 min against 15 min is 7% more, got ' + JSON.stringify(oneMinuteUp.statsMonthCmp));

  const clearGap = await run({ [monthDay(0)]: 900, [monthDay(1)]: 720 });
  assert.match(clearGap.statsMonthCmp, /^Vs last month: \+25% /, 'a gap the figures show keeps its percentage, got ' + JSON.stringify(clearGap.statsMonthCmp));

  const thinWeek = await run({ [ago(0)]: 900, [ago(7)]: 960 });
  assert.match(thinWeek.statsWeek, /^This week: 15 min/, 'sanity: this week prints 15 min, got ' + JSON.stringify(thinWeek.statsWeek));
  assert.match(thinWeek.statsWeek, /6% less than last week/, '15 min against last week\'s 16 min is 6% less, got ' + JSON.stringify(thinWeek.statsWeek));
  assert.doesNotMatch(thinWeek.statsWeek, /same as last week/, 'a whole printed minute apart is not the same week, got ' + JSON.stringify(thinWeek.statsWeek));

  const thinWeek2 = await run({ [ago(0)]: 900, [ago(7)]: 955 });
  assert.match(thinWeek2.statsWeek, /6% less than last week/, 'got ' + JSON.stringify(thinWeek2.statsWeek));

  // Round 9603: this case pinned printed-equality - two weeks a printed minute apart reading "same as
  // last week" - and round 8531 replaced that rule on the week line with a comparison of the raw
  // seconds, so 900 s against 905 s is "1% less" now and the printed-equality state no longer exists.
  // What remains to pin is the state the line still has: two weeks holding the same seconds are the
  // same week. The gap too small to print its size is round 9603's own case on the month line.
  const sameWeek = await run({ [ago(0)]: 900, [ago(7)]: 900 });
  assert.match(sameWeek.statsWeek, /same as last week/, 'two weeks holding the same seconds are the same week, got ' + JSON.stringify(sameWeek.statsWeek));
});
