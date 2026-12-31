const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {};
  days[dk(new Date())] = 7200;
  days[dk(new Date(Date.now() - 86400000))] = 7200;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 14400, plays: 4, videos: { dQw4w9WgXcQ: { secs: 14400, plays: 4, title: 'Test video' } }, days, hours: { 21: 14400 } });
  await boot();
  const text = await p.evaluate(() => {
    const el = document.getElementById('statsInsight');
    return el ? el.textContent : null;
  });
  assert.ok(text && text.length > 10, 'the insights line is drawn, got ' + JSON.stringify(text));
  assert.ok(!/0 min/.test(text), 'the insights line does not read "0 min", got "' + text + '"');
  assert.match(text, /2 hr/, 'it reads "2 hr", got "' + text + '"');
  console.log('PASS the insights line reads "2 hr", not "2 hr 0 min"');
});
