const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (secs) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.secs, plays: 1, firstDay: s.today, videos: { aaa: { secs: s.secs, plays: 1, title: 'A' } }, days: { [s.today]: s.secs }, hours: { 21: s.secs } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
    }, { secs, today });
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => ({
      goal: (document.getElementById('goalStatus') || {}).textContent.replace(/\s+/g, ' ').trim(),
      hook: typeof window.__vpGring7529,
    }));
  };

  // Round 7529 asked the ring to answer the same question as the goal line, and it was written when the
  // line rounded its minutes: 870 s read "15 min" and "Goal reached!". Round 9043 floors the minutes and
  // round 8528 states the rule, and round 8529 brought the ring onto it - the ring takes the same raw
  // seconds as the line, floors its percentage the same way, and calls the goal reached at the same
  // second. The property this test protects is the agreement, and it is asserted against that rule now:
  // 870 s reads 14 min of 15, 96% and not reached, on the card and on the ring.
  const atGoal = await run(870);
  console.log('870 s card: "' + atGoal.goal + '" | ring hook: ' + atGoal.hook);
  assert.equal(atGoal.hook, 'function', 'the goal ring view is exposed for this test, got ' + JSON.stringify(atGoal.hook));
  assert.match(atGoal.goal, /14 min \/ 15 min \(96%\)/, 'sanity: 870 s floors to 14 min of 15, so 96%, got ' + JSON.stringify(atGoal.goal));
  assert.doesNotMatch(atGoal.goal, /Goal reached!/, 'and the card does not call it reached, got ' + JSON.stringify(atGoal.goal));

  const v = await p.evaluate(() => ({
    under: window.__vpGring7529(866, 15),
    printed: window.__vpGring7529(870, 15),
    between: window.__vpGring7529(890, 15),
    rounded: window.__vpGring7529(1740, 30),
    zero: window.__vpGring7529(0, 15),
    past: window.__vpGring7529(3000, 15),
  }));
  console.log('ring: under=' + JSON.stringify(v.under) + ' printed=' + JSON.stringify(v.printed) + ' between=' + JSON.stringify(v.between) + ' rounded=' + JSON.stringify(v.rounded) + ' zero=' + JSON.stringify(v.zero) + ' past=' + JSON.stringify(v.past));
  assert.equal(v.under.done, false, 'a day that still prints 14 min must not fill the ring, got ' + JSON.stringify(v.under));
  assert.equal(v.under.pct, 96, 'the ring floors the raw seconds the card reads (866 of 900 is 96%), got ' + JSON.stringify(v.under));
  assert.equal(v.printed.done, false, '870 s is short of the goal and the ring does not call it reached, got ' + JSON.stringify(v.printed));
  assert.equal(v.printed.pct, 96, 'and it reads 96%, the same as the card, got ' + JSON.stringify(v.printed));
  assert.equal(v.between.done, false, '890 s is still short of 900, got ' + JSON.stringify(v.between));
  assert.equal(v.between.pct, 98, 'and reads 98%, got ' + JSON.stringify(v.between));
  assert.equal(v.rounded.done, false, '1740 s of a 30 min goal is not reached, got ' + JSON.stringify(v.rounded));
  assert.equal(v.rounded.pct, 96, 'and floors to 96% rather than rounding to 97, got ' + JSON.stringify(v.rounded));
  assert.equal(v.zero.pct, 0, 'an empty day reads 0%, got ' + JSON.stringify(v.zero));
  assert.equal(v.zero.done, false, 'an empty day is not reached, got ' + JSON.stringify(v.zero));
  assert.equal(v.past.pct, 100, 'past the goal stays at 100%, got ' + JSON.stringify(v.past));
  assert.equal(v.past.p, 1, 'past the goal stays full, got ' + JSON.stringify(v.past));

  const under = await run(869);
  console.log('869 s card: "' + under.goal + '"');
  assert.doesNotMatch(under.goal, /Goal reached!/, 'sanity: 869 s prints 14 min, so the card does not say reached, got ' + JSON.stringify(under.goal));
});
