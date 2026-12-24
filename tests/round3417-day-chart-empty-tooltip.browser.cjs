const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {};
  days[dk(new Date())] = 0;                          // today, nothing watched
  days[dk(new Date(Date.now() - 86400000))] = 1800;  // yesterday, 30 min
  days[dk(new Date(Date.now() - 2 * 86400000))] = 900;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 2700, plays: 2, videos: { dQw4w9WgXcQ: { secs: 2700, plays: 2, title: 'Test video' } }, days, hours: { 21: 2700 } });
  await boot();
  const bars = await p.evaluate(() => [...document.querySelectorAll('#statsDays .stats-day .stats-bar')].map((b) => ({ title: b.title, cls: b.className, h: parseInt(b.style.height, 10) || 0 })));
  assert.equal(bars.length, 7, 'seven day bars are drawn');
  const today = bars[6];
  assert.match(today.title, /No watching/, 'the day with nothing watched says "No watching" in its tooltip, got "' + today.title + '"');
  assert.ok(!/0 sec/.test(today.title), 'it does not say "0 sec", got "' + today.title + '"');
  const aria = await p.evaluate(() => document.getElementById('statsDays').getAttribute('aria-label'));
  assert.match(aria, /No watching/, 'the screen-reader label says the empty day had no watching, got "' + aria + '"');
  const yest = bars[5];
  assert.match(yest.title, /30 min/, 'a day with watching still names its time, got "' + yest.title + '"');
  console.log('PASS the empty day in the 7-day chart says "No watching"');
});
