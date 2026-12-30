// Round 9938: the insights line reads the same store as the card.
//
// Rounds 9934-9937 cleaned a day that has not happened out of the panel's own copy, but the insights line parses
// vp-stats.v1 itself and counted the raw file: with a day four days ahead holding 2 hr and two plays it read "Average per
// active day: 40 min" where the card's own five active days average 25 min, and "Most replayed: B (5 plays)" where the row
// under it showed 3. One card, two copies of one store, two answers.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (withFuture) => p.evaluate((f) => {
    const days = { '2026-12-01': 600, '2026-12-10': 1800, '2026-12-15': 3600, '2026-12-16': 1200, '2026-12-17': 300 };
    const stats = { total: 7500, plays: 6, firstDay: '2026-12-01',
      videos: { a: { secs: 3600, plays: 3, title: 'A' }, b: { secs: 3900, plays: 3, title: 'B' } },
      days: days, hours: { 9: 1200, 20: 6300 } };
    if (f) {
      days['2026-12-20'] = 7200;
      stats.total = 7500 + 7200;
      stats.plays = 6 + 2;
      stats.videos.b.secs = 3900 + 7200;
      stats.videos.b.plays = 3 + 2;
      stats.hours[9] = 1200 + 3600;
      stats.vday = { '2026-12-20': { b: { secs: 7200, plays: 2 } } };
      stats.hday = { '2026-12-20': { 9: 3600 } };
    }
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(stats));
  }, withFuture);
  const read = () => p.evaluate(() => {
    const g = (id) => { const e = document.getElementById(id); return e ? ((e.hidden ? 'HIDDEN:' : '') + (e.textContent || '').replace(/\s+/g, ' ').trim()) : 'missing'; };
    return { insight: g('statsInsight'), total: g('statsTotal'), rows: Array.prototype.map.call(document.querySelectorAll('#statsList .stats-li-nums'), (n) => (n.textContent || '').replace(/\s+/g, ' ').trim()) };
  });

  await seed(false);
  await boot();
  await p.waitForTimeout(1200);
  const clean = await read();
  assert.match(clean.insight, /Average per active day: 25 min/, 'the control averages five active days: ' + JSON.stringify(clean.insight));
  assert.match(clean.insight, /Most replayed: 2 videos \(3 plays each\)/, 'the control names three plays each: ' + JSON.stringify(clean.insight));

  await seed(true);
  await boot();
  await p.waitForTimeout(1200);
  const future = await read();
  assert.equal(future.insight, clean.insight, 'the insights line reads the same store as the card: ' + JSON.stringify(future.insight) + ' vs ' + JSON.stringify(clean.insight));
  assert.equal(future.total, clean.total, 'and the totals line is unchanged by the future day: ' + JSON.stringify(future.total));
  assert.deepEqual(future.rows, clean.rows, 'and the rows are unchanged: ' + JSON.stringify(future.rows));

  assert.deepEqual(errors, []);
  console.log('PASS the insights line reads the same store as the card');
}).catch(e => { console.error(e); process.exitCode = 1; });
