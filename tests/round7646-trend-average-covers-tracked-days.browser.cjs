const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-16T12:00:00Z') });
  await p.setViewportSize({ width: 390, height: 1200 });
  const run = async (firstDay, days) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 3, firstDay: s.firstDay, videos: { aaaaaaaaaaa: { secs: s.total, plays: 3, title: 'A' } }, days: s.days, hours: { 20: s.total } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { firstDay, days, total: Object.keys(days).reduce((a, k) => a + days[k], 0) });
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const card = document.getElementById('trendCard'); if (card) card.open = true;
      await new Promise((r) => setTimeout(r, 500));
      const e = document.getElementById('trendSum');
      return e ? e.textContent.replace(/\s+/g, ' ').trim() : '(missing)';
    });
  };

  // Three days of history: the average covers those three days, not fourteen.
  const short = await run('2027-05-14', { '2027-05-14': 600, '2027-05-15': 600, '2027-05-16': 600 });
  console.log('three tracked days: trend sum "' + short + '"');
  // Round 7646: the card divided by all fourteen days while the panel's "Daily average" divides by
  // the days since tracking began, so the same phone read "Daily average: 2 min" here and
  // "10 min . 3 days" on the line above it.
  assert.match(short, /Daily average: 10 min \u00b7 3 days/, 'the average covers the three tracked days, got ' + JSON.stringify(short));

  // A full window keeps the plain figure.
  const full = await run('2027-04-20', { '2027-05-10': 600, '2027-05-11': 600, '2027-05-12': 600, '2027-05-13': 600, '2027-05-14': 600, '2027-05-15': 600, '2027-05-16': 600 });
  console.log('full fourteen day window: trend sum "' + full + '"');
  assert.match(full, /Daily average: 5 min$/, 'a full fourteen day window needs no day count, got ' + JSON.stringify(full));
});
