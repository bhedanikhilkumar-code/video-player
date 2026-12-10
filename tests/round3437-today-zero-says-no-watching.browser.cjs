const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const at = (o) => dk(new Date(Date.now() - o * 86400000));
  const seed = async (days, total, lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { st: { total, plays: 3, videos: { a: { secs: total, plays: 3, title: 'Vid' } }, days, hours: { 20: total } }, lang });
    await boot();
    return p.evaluate(() => {
      const today = (document.getElementById('statsToday') || {}).textContent || '';
      const bars = [...document.querySelectorAll('#statsDays .stats-day i')].map((b) => b.title || '');
      const last = bars[bars.length - 1] || '';
      return { today, last };
    });
  };

  // Watched yesterday, nothing today: the panel line and the chart must use the same words.
  const quiet = await seed({ [at(1)]: 3600, [at(2)]: 1800 }, 5400, 'en');
  assert.match(quiet.last, /No watching/, 'the chart says No watching for today, got "' + quiet.last + '"');
  assert.equal(quiet.today, 'Today: No watching', 'the panel line uses the chart words, got "' + quiet.today + '"');
  assert.ok(!/0 sec/.test(quiet.today), 'the panel line does not say 0 sec, got "' + quiet.today + '"');

  // A day with watching still shows the time.
  const busy = await seed({ [at(0)]: 600, [at(1)]: 3600 }, 4200, 'en');
  assert.equal(busy.today, 'Today: 10 min', 'a day with watching still shows the time, got "' + busy.today + '"');

  // Hindi uses its own words for the same state.
  const hi = await seed({ [at(1)]: 3600, [at(2)]: 1800 }, 5400, 'hi');
  assert.equal(hi.today, 'आज: कुछ नहीं देखा', 'the Hindi line says कुछ नहीं देखा, got "' + hi.today + '"');

  console.log('PASS a day with nothing watched reads No watching on the panel and the chart');
});
