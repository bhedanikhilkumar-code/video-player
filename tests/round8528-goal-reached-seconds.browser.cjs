/* Round 8528: the goal line said "Goal reached!" one second before the goal was met.

   The figure beside the goal came from a formatter that rounds to the nearest minute, and the
   percentage and the reached test were both taken from that rounded figure. So 899 seconds against a
   900 second goal became 900, printed as "15 min / 15 min (100%) · Goal reached!" while the person had
   watched one second short - and the same rounding fed the day streak, the weekly goal line, the saved
   strip and the celebration that fires when a tick crosses the goal. Round 7518 chose the rounded figure
   deliberately, so that a line would not print two equal figures beside a percentage that denies them;
   the cure was worse than the complaint, because it made the card claim something untrue.

   The fix keeps both: the percentage and every reached test use the raw seconds, and the figure beside
   them floors to the whole minute actually watched. 899 s now reads "14 min / 15 min (99%)", 900 s reads
   "15 min / 15 min (100%) · Goal reached!", and 931 s reads "15 min / 15 min (100%) · Goal reached!" -
   the figures and the percentage still agree, and nothing is claimed before it is true. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return dk(d); };
  await p.clock.install({ time: new Date(at) });

  const run = async ({ today, yest, goalMin, weekGoal, weekTotal }) => {
    const days = {}; days[ago(0)] = today; days[ago(1)] = yest;
    // A Wednesday the 12th sits inside the same calendar week as the 15th, so a week total needs it.
    days[ago(3)] = Math.max(0, weekTotal - today - yest);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: a.goalMin, weekGoalMin: a.weekGoal, badgesSeed: true, badges: {} }));
      localStorage.setItem('vp-stats.v1', JSON.stringify(a.stats));
    }, { goalMin, weekGoal, stats: { total: today + yest + Math.max(0, weekTotal - today - yest), plays: 6, firstDay: ago(3), videos: { dQw4w9WgXcQ: { secs: 900, plays: 6, title: 'Alpha' } }, days, hours: { 20: today } } });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(600);
    return p.evaluate(() => {
      const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
      return { goal: g('goalStatus'), wgoal: g('wgoalStatus') };
    });
  };

  const base = { goalMin: 15, weekGoal: 0, weekTotal: 0 };
  const short = await run({ ...base, today: 899, yest: 900 });
  assert.ok(!/Goal reached/.test(short.goal), 'one second short of the goal claimed it was reached: ' + short.goal);
  assert.ok(/\(99%\)/.test(short.goal), 'one second short of a 15 min goal should read 99%: ' + short.goal);
  assert.ok(/14 min \/ 15 min/.test(short.goal), 'the figure should floor to the minutes actually watched: ' + short.goal);
  assert.ok(!/2 day goal streak/.test(short.goal), 'a day one second short of the goal counted in the streak: ' + short.goal);
  assert.ok(/1 day goal streak/.test(short.goal), 'yesterday met the goal, so the streak is one day: ' + short.goal);

  const met = await run({ ...base, today: 900, yest: 900 });
  assert.ok(/Goal reached/.test(met.goal), 'a met goal was not called reached: ' + met.goal);
  assert.ok(/\(100%\)/.test(met.goal) && /15 min \/ 15 min/.test(met.goal), 'a met goal should read 15 min / 15 min (100%): ' + met.goal);
  assert.ok(/2 day goal streak/.test(met.goal), 'two met days should be a two day streak: ' + met.goal);

  const over = await run({ ...base, today: 931, yest: 0 });
  assert.ok(/Goal reached/.test(over.goal) && /15 min \/ 15 min \(100%\)/.test(over.goal), 'past the goal the line should still agree with itself: ' + over.goal);

  const wShort = await run({ today: 0, yest: 0, goalMin: 0, weekGoal: 180, weekTotal: 10799 });
  assert.ok(!/Goal reached/.test(wShort.wgoal), 'the weekly line claimed a goal one second short: ' + wShort.wgoal);
  assert.ok(/\(99%\)/.test(wShort.wgoal) && /2 hr 59 min \/ 3 hr/.test(wShort.wgoal), 'the weekly figure should floor too: ' + wShort.wgoal);

  const wMet = await run({ today: 0, yest: 0, goalMin: 0, weekGoal: 180, weekTotal: 10800 });
  assert.ok(/Goal reached/.test(wMet.wgoal), 'a met weekly goal was not called reached: ' + wMet.wgoal);

  console.log('GOALS ' + JSON.stringify({ short: short.goal, met: met.goal, over: over.goal, wShort: wShort.wgoal, wMet: wMet.wgoal }));
  console.log('PASS 8528: the goal lines claim a goal only once the raw seconds reach it, and their figures floor to the minutes watched');
});
