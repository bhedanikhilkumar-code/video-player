const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // Five days with watching inside a six day span: the since line counts five, the daily average
  // divides by six, and both used to call those "days".
  const days = {}; for (let i = 0; i < 5; i++) days[ago(i)] = 900;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { total: 4500, plays: 5, firstDay: ago(5), videos: { dQw4w9WgXcQ: { secs: 4500, plays: 5, title: 'A' } }, days, hours: { 21: 4500 } });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(350);
  const out = await p.evaluate(() => ({
    since: ((document.getElementById('statsSince') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    avg: ((document.getElementById('statsAvg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  }));

  // Round 7535: "N days tracked" and the daily average's "· 6 days" sat two lines apart, both saying
  // days and meaning different things. The count says what it holds now, so the two cannot be read
  // as each other.
  assert.match(out.since, / 5 days with watching$/, 'the since line counts the days with watching, got ' + JSON.stringify(out.since));
  assert.doesNotMatch(out.since, /tracked/, 'and no longer says "tracked", got ' + JSON.stringify(out.since));
  assert.match(out.avg, / 6 days$/, 'the daily average still names the span it divides by, got ' + JSON.stringify(out.avg));
});
