// Round 9610: the subject is unchanged - the daily goal line shows the time actually watched, not the
// goal - and the label it carries moved in round 9001, which named the line's question ("Today's goal")
// and restated its own test but not this one. This test had been red on main since 9001 on the old
// prefix alone: the figures it checks were right the whole time.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 10800; // 3 hours today
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: 60, weekGoalMin: 300 }));
  }, { total: 10800, plays: 3, videos: { dQw4w9WgXcQ: { secs: 10800, plays: 3, title: 'Test video' } }, days, hours: { 21: 10800 } });
  await boot();
  const out = await p.evaluate(() => ({
    daily: document.getElementById('goalStatus').textContent,
    weekly: document.getElementById('wgoalStatus').textContent
  }));
  assert.match(out.daily, /Today's goal: 3 hr \/ 1 hr \(100%\)/, 'the daily line shows the 3 hours watched against the 1 hour goal, got "' + out.daily + '"');
  assert.ok(!/Today's goal: 1 hr \/ 1 hr/.test(out.daily), 'it does not claim only 1 hour was watched, got "' + out.daily + '"');
  assert.match(out.daily, /Goal reached!/, 'it still says the goal was reached');
  assert.match(out.weekly, /3 hr \/ 5 hr \(60%\)/, 'the weekly line shows the real 3 hours against the 5 hour goal, got "' + out.weekly + '"');
  console.log('PASS the goal lines show the time actually watched');
});
