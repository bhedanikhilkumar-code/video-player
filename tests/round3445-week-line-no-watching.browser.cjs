const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date(Date.now() - 30 * 86400000))] = 3600;
  const seed = async (lang, d) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, plays: 2, videos: { a: { secs: 3600, plays: 2, title: 'Test video' } }, days: s.d, hours: { 21: 3600 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, d });
    await boot();
    return p.evaluate(() => document.getElementById('statsWeek').textContent);
  };
  const empty = await seed('en', days);
  assert.match(empty, /^This week: No watching/, 'an empty week reads "No watching", got "' + empty + '"');
  assert.ok(!/0 sec/.test(empty), 'no "0 sec" on the week line, got "' + empty + '"');
  const today = {}; today[dk(new Date())] = 600;
  const some = await seed('en', today);
  assert.match(some, /^This week: 10 min/, 'a week with watching keeps its time, got "' + some + '"');
  const hi = await seed('hi', days);
  assert.ok(!/0 सेकंड/.test(hi) && /कुछ नहीं देखा/.test(hi), 'Hindi empty week uses the localized phrase, got "' + hi + '"');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS an empty week reads "No watching" in English and the localized phrase in Hindi, and a watched week keeps its time: "'
    + some.trim() + '"');
});
