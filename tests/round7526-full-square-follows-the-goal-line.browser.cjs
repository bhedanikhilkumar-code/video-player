const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (secs) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.secs, plays: 1, firstDay: s.today, videos: { aaa: { secs: s.secs, plays: 1, title: 'A' } }, days: { [s.today]: s.secs }, hours: { 21: s.secs } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
    }, { secs, today });
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => {
      const cal = document.getElementById('statsCal');
      const last = cal && cal.lastElementChild;
      return { goal: (document.getElementById('goalStatus') || {}).textContent.replace(/\s+/g, ' ').trim(), square: last ? last.className : '' };
    });
  };

  // Round 7526: the calendar's full square was decided from the raw seconds while the goal line above
  // counts a day reached on the whole seconds it prints (round 7518). A day of 890 s against a 15 min
  // goal read "15 min / 15 min (100%) · Goal reached!" and drew a three-quarter square, under a legend
  // that says a full square is the goal. The square follows the same seconds as the line now.
  // Round 9043 floors the minutes, so 890 s and 899.6 s both print 14 min of 15 and are not reached
  // (round 8528 states that rule); the square is a three-quarter one for those days now, and the
  // property this test protects is the agreement, not the old rounding.
  const near = await run(890);
  console.log('890 s: goal "' + near.goal + '" | square ' + near.square);
  assert.doesNotMatch(near.goal, /Goal reached!/, 'sanity: 890 s floors to 14 min of 15, so it is not reached, got ' + JSON.stringify(near.goal));
  assert.doesNotMatch(near.square, /\bl4\b/, 'and the square for the same day is not full, got ' + JSON.stringify(near.square));
  assert.match(near.square, /\bl3\b/, 'got ' + JSON.stringify(near.square));

  const thin = await run(899.6);
  console.log('899.6 s: goal "' + thin.goal + '" | square ' + thin.square);
  assert.doesNotMatch(thin.goal, /Goal reached!/, 'sanity: got ' + JSON.stringify(thin.goal));
  assert.doesNotMatch(thin.square, /\bl4\b/, 'got ' + JSON.stringify(thin.square));

  const exact = await run(900);
  console.log('900 s: square ' + exact.square);
  assert.match(exact.square, /\bl4\b/, 'an exact goal is still full, got ' + JSON.stringify(exact.square));

  const under = await run(855);
  console.log('855 s: goal "' + under.goal + '" | square ' + under.square);
  assert.doesNotMatch(under.goal, /Goal reached!/, 'sanity: 855 s prints 14 min of 15, so it was not reached, got ' + JSON.stringify(under.goal));
  assert.doesNotMatch(under.square, /\bl4\b/, 'and its square is not full, got ' + JSON.stringify(under.square));
  assert.match(under.square, /\bl3\b/, 'got ' + JSON.stringify(under.square));
});
