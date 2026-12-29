const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  // Watching on the same weekday a week ago, nothing since Monday of this week. Use the day before Monday's
  // week so the case holds on any weekday: the previous Monday.
  const now = new Date(); const dow = (now.getDay() + 6) % 7;
  const lastMon = new Date(now.getTime() - (dow + 7) * 86400000);
  const days = {}; days[dk(lastMon)] = 3600;
  const seed = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, plays: 2, videos: { a: { secs: 3600, plays: 2, title: 'Test video' } }, days: s.d, hours: { 21: 3600 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, d: days });
    await boot();
    return p.evaluate(() => document.getElementById('statsWeek').textContent);
  };
  const en = await seed('en');
  assert.equal(en, 'This week: No watching \u00b7 nothing to compare yet', 'an empty week has nothing to compare, got "' + en + '"');
  assert.ok(!/100%/.test(en), 'no percentage of nothing, got "' + en + '"');
  const hi = await seed('hi');
  assert.ok(/तुलना/.test(hi) && !/100%/.test(hi), 'Hindi is localized, got "' + hi + '"');
  const gu = await seed('gu');
  assert.ok(/સરખામણી/.test(gu) && !/100%/.test(gu), 'Gujarati is localized, got "' + gu + '"');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS an empty week says there is nothing to compare in all three languages, and never 100%: "'
    + gu.trim() + '"');
});
