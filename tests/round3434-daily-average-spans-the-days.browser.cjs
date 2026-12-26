// Round 9614: the subject is unchanged - the daily average divides the lifetime total by the days the
// totals span, not by the days that were watched - and the line names the span it divides by since round
// 8544 ("10 days since Dec 5, 2026"), so a card carrying both this line and the "in the last 100 days"
// notes cannot be read as one span described two ways. This test pinned the bare day count and had been
// red on main since 8544 on the wording alone; the figures it protects were right the whole time.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const at = (off) => dk(new Date(Date.now() - off * 86400000));
  // Three watched hours, spread over ten days: one hour nine days ago, one a week ago, one yesterday.
  const days = {}; days[at(9)] = 3600; days[at(7)] = 3600; days[at(1)] = 3600;
  const total = 10800;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { st: { total, plays: 3, videos: { dQw4w9WgXcQ: { secs: total, plays: 3, title: 'Test video' } }, days, hours: { 20: total } } });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  const t = await p.evaluate(() => ({
    avg: (document.getElementById('statsAvg') || {}).textContent || '',
    insight: (document.getElementById('statsInsight') || {}).textContent || '',
    since: (document.getElementById('statsSince') || {}).textContent || ''
  }));
  // Ten days from the first watched day up to today, three hours watched: 18 minutes a day.
  assert.match(t.avg, /^Daily average: 18 min \u00b7 10 days since /, 'the daily average covers the ten days the totals span and names where the span starts, got "' + t.avg + '"');
  assert.ok(!/· 3 days/.test(t.avg), 'the daily average is not an average of the three watched days, got "' + t.avg + '"');
  // The insight keeps its own figure: the average of the days actually watched.
  assert.match(t.insight, /Average per active day: 1 hr/, 'the per active day figure stays an average of watched days, got "' + t.insight + '"');
  assert.ok(!t.insight.includes('18 min'), 'the two averages are different questions, got "' + t.insight + '"');
  console.log('PASS the daily average spans the tracked days while the insight averages watched days');
});
