// GUARD-BUDGET: 265 s - w8 measured this guard at about 85 s standalone at fc4ac531, twice, exit 0 (2026-12-23); Raised to 265 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// this box cannot budget a browser guard of its own, so 85 s is w8's number and 100 s is a margin over the slowest
// measured run. The guard was never wrong and never slow: it inherited a number that was not its own, and the sample
// killed it at 30 s because of it. Round 13471 gives it the number it measured. A future red on it is a truthful red, not
// a reason to raise the number again.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (secs, prefs) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.secs, plays: 2, firstDay: s.today, videos: { aaaaaaaaaaa: { secs: s.secs, plays: 2, title: 'A' } }, days: { [s.today]: s.secs }, hours: { 21: s.secs } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }, s.prefs)));
    }, { secs, prefs, today });
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => {
      const o = {};
      ['goalStatus', 'wgoalStatus'].forEach((id) => { const e = document.getElementById(id); if (e && !e.hidden) o[id] = e.textContent.replace(/\s+/g, ' ').trim(); });
      return o;
    });
  };
  // The line is labelled "Today's goal" on the card and on the strip (index.html:24545 and :31736);
  // this helper said "Today:", which no line has said since the goal line took its own label.
  const day = (text, pct) => "Today's goal: " + text + ' / 15 min (' + pct + '%)';
  const week = (text, pct) => 'This week: ' + text + ' / 3 hr (' + pct + '%)';

  // Round 7518 asked for figures and share that agree, and it was written when the formatter rounded:
  // 890 s printed "15 min / 15 min" and the round made the share 100% and the day reached. Round 9043
  // floors the minutes now, and round 8528 states the rule that follows from it: the share is the
  // seconds actually watched, floored (goalPct8528), so one second short of a 15 min goal reads
  // "14 min / 15 min (99%)" and is not reached. 899.6 s is that day. The property this test protects
  // is unchanged - 100% and "Goal reached" always arrive together - so it pins the floored line now.
  const thin = await run(899.6, { goalMin: 15 });
  console.log('899.6 s: "' + thin.goalStatus + '"');
  assert.ok(thin.goalStatus.startsWith(day('14 min', 99)), '899.6 s floors to 14 min of 15, so 99%, got ' + JSON.stringify(thin.goalStatus));
  assert.doesNotMatch(thin.goalStatus, /Goal reached!/, 'one second short of the goal is not reached, got ' + JSON.stringify(thin.goalStatus));
  assert.doesNotMatch(thin.goalStatus, /day streak/, 'and the day does not count toward the streak, got ' + JSON.stringify(thin.goalStatus));

  const near = await run(890, { goalMin: 15 });
  console.log('890 s: "' + near.goalStatus + '"');
  assert.ok(near.goalStatus.startsWith(day('14 min', 98)), '890 s floors to 14 min of 15, so 98%, got ' + JSON.stringify(near.goalStatus));
  assert.doesNotMatch(near.goalStatus, /Goal reached!/, 'got ' + JSON.stringify(near.goalStatus));

  // Under the printed figure the line still says what it shows.
  const under = await run(855, { goalMin: 15 });
  console.log('855 s: "' + under.goalStatus + '"');
  assert.ok(under.goalStatus.startsWith(day('14 min', 95)), '855 s is 14 min of 15, so 95%, got ' + JSON.stringify(under.goalStatus));
  assert.doesNotMatch(under.goalStatus, /Goal reached!/, 'and it was not reached, got ' + JSON.stringify(under.goalStatus));
  assert.doesNotMatch(under.goalStatus, /day streak/, 'nor does it count a streak day, got ' + JSON.stringify(under.goalStatus));

  // The weekly line follows the same rule: 10790 s prints 3 hr of a 3 hr goal.
  const weekly = await run(10790, { weekGoalMin: 180 });
  console.log('10790 s week: "' + weekly.wgoalStatus + '"');
  assert.ok(weekly.wgoalStatus.startsWith(week('2 hr 59 min', 99)), '10790 s floors to 2 hr 59 min of 3 hr, so 99%, got ' + JSON.stringify(weekly.wgoalStatus));
  assert.doesNotMatch(weekly.wgoalStatus, /Goal reached!/, 'and the week is not reached either, got ' + JSON.stringify(weekly.wgoalStatus));
  const weeklyUnder = await run(10760, { weekGoalMin: 180 });
  console.log('10760 s week: "' + weeklyUnder.wgoalStatus + '"');
  assert.ok(weeklyUnder.wgoalStatus.startsWith(week('2 hr 59 min', 99)), '10760 s prints 2 hr 59 min of 3 hr, so 99%, got ' + JSON.stringify(weeklyUnder.wgoalStatus));
  assert.doesNotMatch(weeklyUnder.wgoalStatus, /Goal reached!/, 'got ' + JSON.stringify(weeklyUnder.wgoalStatus));
});
