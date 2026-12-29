const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (secs) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.secs, plays: 1, firstDay: s.today, videos: { aaa: { secs: s.secs, plays: 1, title: 'A' } }, days: { [s.today]: s.secs }, hours: { 21: s.secs } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
      localStorage.removeItem('vp-goal-cheer.v1');
    }, { secs, today });
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => ({
      goal: (document.getElementById('goalStatus') || {}).textContent.replace(/\s+/g, ' ').trim(),
      hook: typeof window.__vpGoalCrossed7528,
    }));
  };

  // Round 7528: the celebration fired when the raw seconds crossed the goal while the card counts a
  // day reached on the whole seconds it prints (round 7518), so the confetti could land a printed
  // minute after the card said "Goal reached!". The tick asks the same question the card answers.
  const atGoal = await run(870);
  assert.equal(atGoal.hook, 'function', 'the crossing check is exposed for this test, got ' + JSON.stringify(atGoal.hook));
  assert.match(atGoal.goal, /Goal reached!/, 'sanity: 870 s prints 15 min of 15, so the card says reached, got ' + JSON.stringify(atGoal.goal));
  const crossing = await p.evaluate(() => ({ crossed: window.__vpGoalCrossed7528(867, 870), already: window.__vpGoalCrossed7528(897, 900), under: window.__vpGoalCrossed7528(866, 869), fromZero: window.__vpGoalCrossed7528(0, 900) }));
  assert.equal(crossing.crossed, true, 'the tick that prints 15 min fires the celebration, got ' + JSON.stringify(crossing));
  assert.equal(crossing.already, false, 'a tick after the printed goal was already met does not fire it again, got ' + JSON.stringify(crossing));
  assert.equal(crossing.under, false, 'a tick that still prints 14 min does not fire it, got ' + JSON.stringify(crossing));
  assert.equal(crossing.fromZero, true, 'a first sitting that jumps straight past the goal fires it once, got ' + JSON.stringify(crossing));

  const under = await run(869);
  assert.doesNotMatch(under.goal, /Goal reached!/, 'sanity: 869 s prints 14 min, so the card does not say reached, got ' + JSON.stringify(under.goal));
});
