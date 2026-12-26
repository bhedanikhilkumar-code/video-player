// Round 9617: the day seeded as "12 min, just under the goal" was 700 seconds, which is 11 min 40 s - it
// printed 12 min while the formatter rounded and prints 11 min since round 9043 made it floor, so the
// lookup for a "12 min" cell found nothing. The seed is 720 seconds now, which is twelve minutes under a
// flooring formatter, so the comment, the lookup and the level all describe the same day again.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const days = {};
  days[dk(new Date(now.getTime() - 1 * 86400000))] = 300;   // 5 min of a 15 min goal
  days[dk(new Date(now.getTime() - 2 * 86400000))] = 720;   // 12 min, just under the goal
  days[dk(new Date(now.getTime() - 3 * 86400000))] = 900;   // exactly the goal
  days[dk(new Date(now.getTime() - 4 * 86400000))] = 1500;  // past the goal
  const run = async (goalMin) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3400, plays: 5, firstDay: s.first, videos: { aaaaaaaaaaa: { secs: 3400, plays: 5, title: 'A' } }, days: s.days, hours: { 21: 3400 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: s.goalMin }));
    }, { days, first: dk(new Date(now.getTime() - 10 * 86400000)), goalMin });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const cells = [].slice.call(document.getElementById('statsCal').querySelectorAll('i'));
      const byDay = {};
      cells.forEach((c) => { const m = /^([A-Za-z]{3}, [A-Za-z]{3} \d+): (.*)$/.exec(c.title || ''); if (m) byDay[m[1]] = { cls: c.className, mins: m[2] }; });
      return { byDay, legend: (document.getElementById('statsCalLab').textContent || '').replace(/\s+/g, ' ').trim() };
    });
  };
  const withGoal = await run(15);
  assert.match(withGoal.legend, /full square = daily goal/, 'the legend still explains the full square, got "' + withGoal.legend + '"');
  const daysOut = Object.keys(withGoal.byDay).map((k) => ({ day: k, cls: withGoal.byDay[k].cls, mins: withGoal.byDay[k].mins }));
  const over = daysOut.find((d) => d.mins === '25 min');
  const exact = daysOut.find((d) => d.mins === '15 min');
  const under = daysOut.find((d) => d.mins === '12 min');
  const small = daysOut.find((d) => d.mins === '5 min');
  console.log('calendar: legend "' + withGoal.legend + '" | 25 min=' + (over && over.cls) + ' 15 min=' + (exact && exact.cls) + ' 12 min=' + (under && under.cls) + ' 5 min=' + (small && small.cls));
  assert.ok(over && exact && under && small, 'the four seeded days are on the calendar, got ' + JSON.stringify(daysOut));
  assert.match(over.cls, /\bl4\b/, 'a day past the goal is a full square, got "' + over.cls + '"');
  assert.match(exact.cls, /\bl4\b/, 'a day that met the goal is a full square, got "' + exact.cls + '"');
  assert.doesNotMatch(under.cls, /\bl4\b/, 'a day just under the goal is not a full square, got "' + under.cls + '" for ' + under.mins);
  assert.match(under.cls, /\bl3\b/, 'a day just under the goal is the darkest below-goal square, got "' + under.cls + '"');
  assert.match(small.cls, /\bl[12]\b/, 'a small day is a light square, got "' + small.cls + '"');
  assert.ok(!/\bl4\b/.test(small.cls), 'a small day is never full');
  const noGoal = await run(0);
  assert.ok(!/full square/.test(noGoal.legend), 'without a goal the legend drops the goal note, got "' + noGoal.legend + '"');
  const levels = new Set(Object.keys(noGoal.byDay).map((k) => noGoal.byDay[k].cls).filter((c) => /l\d/.test(c)));
  console.log('no goal: legend "' + noGoal.legend + '" levels ' + JSON.stringify([...levels]) + ' over ' + Object.keys(noGoal.byDay).length + ' days');
  assert.ok(levels.size >= 2, 'without a goal the days still spread over levels, got ' + JSON.stringify([...levels]));
});
