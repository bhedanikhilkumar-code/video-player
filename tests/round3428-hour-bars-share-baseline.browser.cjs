const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 3600;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 3600, plays: 2, videos: { dQw4w9WgXcQ: { secs: 3600, plays: 2, title: 'Test video' } }, days, hours: { 0: 600, 6: 1200, 18: 1800 } });
  await boot();
  const bottoms = await p.evaluate(() => [...document.querySelectorAll('#statsHours .stats-hour i')].map((b) => Math.round(b.getBoundingClientRect().bottom * 10) / 10));
  assert.equal(bottoms.length, 24, 'twenty-four hour bars are drawn, got ' + bottoms.length);
  const min = Math.min(...bottoms), max = Math.max(...bottoms);
  assert.ok(max - min <= 1, 'every hour bar starts from the same baseline, got bottoms ' + JSON.stringify(bottoms));
  console.log('PASS all 24 hour bars share one baseline (' + min + ')');
});
