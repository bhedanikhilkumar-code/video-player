// Round 8503: the Yesterday line's "usual day" figure named no day count, on a card whose daily
// average names its own ("22 min . 6 days") over a different span - two averages a reader could not
// reconcile - and it printed a "usual" figure from a single finished day. It names its days now and
// waits for two of them, the way the daily average does.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const seed = async (finished) => {
    const days = {};
    days[dk(new Date())] = 300;
    days[dk(new Date(Date.now() - 86400000))] = 3600;
    finished.forEach((s, i) => { days[dk(new Date(Date.now() - (i + 2) * 86400000))] = s; });
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    }, { total: 3900 + finished.reduce((a, b) => a + b, 0), plays: 6, videos: { dQw4w9WgXcQ: { secs: 3900, plays: 6, title: 'Test video' } }, days, hours: { 21: 3900 } });
    await boot();
    return p.evaluate(() => document.getElementById('statsYest').textContent);
  };
  const three = await seed([1800, 1800, 1800]);
  assert.equal(three, 'Yesterday: 1 hr \u00b7 usual day 30 min (3 days)',
    'the usual day names the days it averages, got ' + JSON.stringify(three));
  const one = await seed([1800]);
  assert.equal(one, 'Yesterday: 1 hr',
    'one finished day is not a usual day, so the figure stays away, got ' + JSON.stringify(one));
  assert.ok(!/usual day/.test(one), 'and nothing claims a usual day from it, got ' + JSON.stringify(one));
  console.log('PASS the usual day figure names its days and waits for two of them');
});
