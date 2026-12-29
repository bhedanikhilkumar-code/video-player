const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {};
  // two weeks of watching, but never on a Friday
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.now() - i * 86400000);
    if (d.getDay() === 5) continue;
    days[dk(d)] = 1800 + (i % 3) * 600;
  }
  const total = Object.values(days).reduce((a, b) => a + b, 0);
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 12, videos: { dQw4w9WgXcQ: { secs: total, plays: 12, title: 'Test video' } }, days, hours: { 21: 1800 } });
  await boot();
  const out = await p.evaluate(() => {
    const box = document.getElementById('statsWday');
    const bars = [...box.children].map((c) => { const b = c.querySelector('.stats-bar'); return { cls: b.className, h: parseInt(b.style.height, 10) || 0, title: b.title }; });
    return { bars, aria: box.getAttribute('aria-label') };
  });
  assert.equal(out.bars.length, 7, 'seven weekday bars are drawn');
  const friday = out.bars[4];
  assert.match(friday.cls, /zero/, 'the weekday with no watched days is marked empty, got "' + friday.cls + '"');
  assert.ok(friday.h <= 2, 'the empty weekday draws a flat baseline, got ' + friday.h + 'px');
  assert.match(friday.title, /No watching/, 'its tooltip says there was no watching, got "' + friday.title + '"');
  const watched = out.bars.filter((b, i) => i !== 4);
  assert.ok(watched.every((b) => b.h >= 3 && !/zero/.test(b.cls)), 'the other weekdays still draw their bars');
  assert.match(out.aria, /No watching/, 'the screen-reader label says Friday had no watching');
  console.log('PASS a weekday with no watching reads as empty in the weekday chart');
});
