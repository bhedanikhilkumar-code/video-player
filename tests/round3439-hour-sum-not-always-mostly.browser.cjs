const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const day = dk(new Date());
  const seed = async (hours, lang) => {
    const total = Object.values(hours).reduce((a, b) => a + b, 0);
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { st: { total, plays: 1, videos: { a: { secs: total, plays: 1, title: 'Vid' } }, days: { [day]: total }, hours }, lang });
    await boot();
    return p.evaluate(() => (document.getElementById('statsHoursSum') || {}).textContent || '');
  };

  // Spread evenly over the day: no block holds a majority, so the line must not claim a habit.
  const even = {};
  for (let h = 0; h < 24; h++) even[h] = 300;
  const spread = await seed(even, 'en');
  assert.equal(spread, 'Your watching is spread across the day.', 'an even spread says so, got "' + spread + '"');
  assert.ok(!/mostly/i.test(spread), 'an even spread is not called mostly anything, got "' + spread + '"');

  // Everything in one evening hour is a habit worth naming.
  const evening = await seed({ 20: 7200 }, 'en');
  assert.equal(evening, 'You mostly watch in the evening. (100%)', 'a clear evening habit is named, got "' + evening + '"');

  // Hindi gets the same distinction.
  const hiSpread = await seed(even, 'hi');
  assert.equal(hiSpread, 'आपका देखना दिन भर में फैला है.', 'the Hindi spread line is localized, got "' + hiSpread + '"');
  const hiEvening = await seed({ 20: 7200 }, 'hi');
  assert.match(hiEvening, /^आप ज़्यादातर शाम को देखते हैं\. \(100%\)$/, 'the Hindi habit line is unchanged, got "' + hiEvening + '"');

  console.log('PASS the hour summary only names a habit when one block holds the watching');
});
