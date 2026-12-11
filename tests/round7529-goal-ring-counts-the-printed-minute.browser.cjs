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

  // Round 7529: the goal ring on the video counted the raw seconds of today against the goal, while
  // the card (7518), the calendar square (7526), the today strip (7527) and the celebration (7528)
  // count the seconds they print - 870 s of a 15 min goal already reads "15 min" and "Goal reached!".
  // The ring sat at 96% beside a card saying the goal was reached, its own "Daily goal reached!"
  // toast waited for 900 raw seconds, and it floored the percentage where the card rounds it.
  const atGoal = await run(870);
  assert.equal(atGoal.hook, 'function', 'the goal ring view is exposed for this test, got ' + JSON.stringify(atGoal.hook));
  assert.match(atGoal.goal, /Goal reached!/, 'sanity: 870 s prints 15 min of 15, so the card says reached, got ' + JSON.stringify(atGoal.goal));

  const v = await p.evaluate(() => ({
    under: window.__vpGring7529(866, 15),
    printed: window.__vpGring7529(870, 15),
    between: window.__vpGring7529(890, 15),
    rounded: window.__vpGring7529(1740, 30),
    zero: window.__vpGring7529(0, 15),
    past: window.__vpGring7529(3000, 15),
  }));
  assert.equal(v.under.done, false, 'a day that still prints 14 min must not fill the ring, got ' + JSON.stringify(v.under));
  assert.equal(v.under.pct, 93, 'the ring reads the percentage of the printed 14 min, like the card, got ' + JSON.stringify(v.under));
  assert.equal(v.printed.done, true, 'the same 870 s the card calls reached fills the ring, got ' + JSON.stringify(v.printed));
  assert.equal(v.printed.pct, 100, 'a reached goal reads 100%, got ' + JSON.stringify(v.printed));
  assert.equal(v.printed.p, 1, 'a reached goal fills the arc, got ' + JSON.stringify(v.printed));
  assert.equal(v.between.done, true, 'a printed 15 min is reached even under 900 raw seconds, got ' + JSON.stringify(v.between));
  assert.equal(v.between.pct, 100, 'a printed 15 min reads 100% even under 900 raw seconds, got ' + JSON.stringify(v.between));
  assert.equal(v.rounded.done, false, '29 printed min of a 30 min goal is not reached, got ' + JSON.stringify(v.rounded));
  assert.equal(v.rounded.pct, 97, 'the percentage rounds like the card (96.7 reads 97) instead of flooring to 96, got ' + JSON.stringify(v.rounded));
  assert.equal(v.zero.pct, 0, 'an empty day reads 0%, got ' + JSON.stringify(v.zero));
  assert.equal(v.zero.done, false, 'an empty day is not reached, got ' + JSON.stringify(v.zero));
  assert.equal(v.past.pct, 100, 'past the goal stays at 100%, got ' + JSON.stringify(v.past));
  assert.equal(v.past.p, 1, 'past the goal stays full, got ' + JSON.stringify(v.past));

  const under = await run(869);
  assert.doesNotMatch(under.goal, /Goal reached!/, 'sanity: 869 s prints 14 min, so the card does not say reached, got ' + JSON.stringify(under.goal));
});
