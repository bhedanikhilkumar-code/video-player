const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const seed = async (lang, secs) => {
    const days = {}; days[dk(new Date(Date.now() - 86400000))] = 1200; if (secs) days[dk(new Date())] = secs;
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1200 + s.secs, plays: 2, videos: { a: { secs: 1200, plays: 2, title: 'A' } }, days: s.days, hours: { 21: 1200 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, secs, days });
    await boot();
    return p.evaluate(() => (document.getElementById('todayStripTx') || {}).textContent);
  };
  const zero = await seed('en', 0);
  assert.equal(zero, 'Today: No watching \u00b7 See your stats', 'a zero day reads No watching, got "' + zero + '"');
  const some = await seed('en', 600);
  assert.equal(some, 'Today: 10 min watched \u00b7 See your stats', 'a watched day keeps its time, got "' + some + '"');
  const hi = await seed('hi', 0);
  assert.ok(/कुछ नहीं देखा/.test(hi) && !/0 सेकंड/.test(hi), 'Hindi zero day is localized, got "' + hi + '"');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS a zero day reads "' + zero.trim() + '" in English and the localized phrase in Hindi, and a watched day reads "'
    + some.trim() + '"');
});
