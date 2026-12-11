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
  const day = (text, pct) => 'Today: ' + text + ' / 15 min (' + pct + '%)';
  const week = (text, pct) => 'This week: ' + text + ' / 3 hr (' + pct + '%)';

  // Round 7518: 890 s against a 15 min goal printed "15 min / 15 min (99%)" - two equal figures with
  // a percentage that denied it - and 899.6 s printed "(100%)" without "Goal reached!" or the streak.
  const thin = await run(899.6, { goalMin: 15 });
  assert.ok(thin.goalStatus.startsWith(day('15 min', 100)), 'the printed figures are equal so the share is 100%, got ' + JSON.stringify(thin.goalStatus));
  assert.match(thin.goalStatus, /Goal reached!/, '100% of the goal says it was reached, got ' + JSON.stringify(thin.goalStatus));
  assert.match(thin.goalStatus, /1 day streak/, 'and the day counts toward the streak it prints, got ' + JSON.stringify(thin.goalStatus));

  const near = await run(890, { goalMin: 15 });
  assert.ok(near.goalStatus.startsWith(day('15 min', 100)), '890 s prints 15 min, so it is 100%, got ' + JSON.stringify(near.goalStatus));
  assert.match(near.goalStatus, /Goal reached!/, 'got ' + JSON.stringify(near.goalStatus));

  // Under the printed figure the line still says what it shows.
  const under = await run(855, { goalMin: 15 });
  assert.ok(under.goalStatus.startsWith(day('14 min', 93)), '855 s prints 14 min of 15, so 93%, got ' + JSON.stringify(under.goalStatus));
  assert.doesNotMatch(under.goalStatus, /Goal reached!/, 'and it was not reached, got ' + JSON.stringify(under.goalStatus));
  assert.doesNotMatch(under.goalStatus, /day streak/, 'nor does it count a streak day, got ' + JSON.stringify(under.goalStatus));

  // The weekly line follows the same rule: 10790 s prints 3 hr of a 3 hr goal.
  const weekly = await run(10790, { weekGoalMin: 180 });
  assert.ok(weekly.wgoalStatus.startsWith(week('3 hr', 100)), 'the week prints 3 hr of 3 hr, so 100%, got ' + JSON.stringify(weekly.wgoalStatus));
  assert.match(weekly.wgoalStatus, /Goal reached!/, 'got ' + JSON.stringify(weekly.wgoalStatus));
  const weeklyUnder = await run(10760, { weekGoalMin: 180 });
  assert.ok(weeklyUnder.wgoalStatus.startsWith(week('2 hr 59 min', 99)), '10760 s prints 2 hr 59 min of 3 hr, so 99%, got ' + JSON.stringify(weeklyUnder.wgoalStatus));
  assert.doesNotMatch(weeklyUnder.wgoalStatus, /Goal reached!/, 'got ' + JSON.stringify(weeklyUnder.wgoalStatus));
});
