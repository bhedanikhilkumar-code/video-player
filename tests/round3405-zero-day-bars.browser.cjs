const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {};
  // last 7 days: today watched, yesterday nothing, the rest a little
  days[dk(new Date())] = 3600;
  days[dk(new Date(Date.now() - 86400000))] = 0;
  for (let i = 2; i < 7; i++) days[dk(new Date(Date.now() - i * 86400000))] = 600;
  const total = 3600 + 5 * 600;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 6, videos: { dQw4w9WgXcQ: { secs: total, plays: 6, title: 'Test video' } }, days, hours: { 21: 1800 } });
  await boot();
  const out = await p.evaluate(() => {
    const cols = [...document.querySelectorAll('#statsDays .stats-day')];
    const bars = cols.map((c) => { const b = c.querySelector('.stats-bar'); return { cls: b.className, h: parseInt(b.style.height, 10) || 0 }; });
    const hours = [...document.querySelectorAll('#statsHours .stats-hour')].map((c) => { const b = c.firstChild; return { cls: b.className, h: parseInt(b.style.height, 10) || 0 }; });
    return { bars, hours, labels: cols.map((c) => c.textContent.trim()) };
  });
  assert.equal(out.bars.length, 7, 'seven day bars are drawn');
  const zero = out.bars[5];   // yesterday
  const some = out.bars[6];   // today
  const quiet = out.bars[0];
  assert.match(zero.cls, /zero/, 'the day with no watching is marked as empty, got class "' + zero.cls + '"');
  assert.ok(zero.h <= 2, 'the empty day draws a flat baseline, got ' + zero.h + 'px');
  assert.ok(some.h >= 3, 'a watched day still draws a bar, got ' + some.h + 'px');
  assert.ok(quiet.h >= 3, 'a day with a little watching still draws a bar, got ' + quiet.h + 'px');
  const quietHours = out.hours.filter((x) => /zero/.test(x.cls));
  assert.ok(quietHours.length >= 20, 'hours with no watching are marked empty, got ' + quietHours.length);
  assert.ok(quietHours.every((x) => x.h <= 2), 'empty hours draw a flat baseline');
  const hotHour = out.hours[21];
  assert.ok(hotHour.h >= 3 && !/zero/.test(hotHour.cls), 'the watched hour draws a bar, got ' + hotHour.h + 'px');
  console.log('PASS an empty day and an empty hour no longer read as watched');
});
