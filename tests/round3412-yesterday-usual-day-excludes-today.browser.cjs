const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {};
  days[dk(new Date())] = 300;                     // today, still running
  days[dk(new Date(Date.now() - 86400000))] = 3600; // yesterday
  for (let i = 2; i <= 4; i++) days[dk(new Date(Date.now() - i * 86400000))] = 1800; // three full days at 30 min
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 9300, plays: 6, videos: { dQw4w9WgXcQ: { secs: 9300, plays: 6, title: 'Test video' } }, days, hours: { 21: 9300 } });
  await boot();
  const text = await p.evaluate(() => document.getElementById('statsYest').textContent);
  assert.ok(/Yesterday/.test(text), 'the Yesterday line is shown, got ' + JSON.stringify(text));
  assert.match(text, /usual day 30 min/, 'the usual day averages the finished days only (30 min), got "' + text + '"');
  console.log('PASS the usual day average leaves out today\'s unfinished time');
});
