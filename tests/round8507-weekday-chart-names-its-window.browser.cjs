// Round 8507: the weekday chart averages the day totals the device still keeps, and pruneDays() drops
// anything older than 100 days - so on a device past that point every bar covers a window the heading
// never named, while the daily average, best day, weekend line and insights line beside it all say
// "in the last 100 days". The heading says it too, and only when days were actually dropped.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  const seed = async (firstDay) => {
    const days = {}; for (let i = 0; i < 10; i++) days[ago(i)] = 1200;
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { total: 12000, plays: 10, firstDay, videos: { dQw4w9WgXcQ: { secs: 12000, plays: 10, title: 'T' } }, days, hours: { 20: 12000 } });
    await boot();
    return p.evaluate(() => {
      const lab = document.getElementById('statsWdayLab');
      const box = document.getElementById('statsWday');
      const bars = box ? [].map.call(box.querySelectorAll('.stats-bar'), (b) => b.title) : [];
      return { lab: lab ? lab.textContent : null, bars };
    });
  };
  // A device that has been tracking for five months: its older day totals were pruned.
  const old = await seed(ago(150));
  assert.equal(old.lab, 'Watch time by weekday (average per day) \u00b7 in the last 100 days',
    'the heading names the window its bars cover, got ' + JSON.stringify(old.lab));
  // A newer device holds everything, so there is no window to name.
  const fresh = await seed(ago(10));
  assert.equal(fresh.lab, 'Watch time by weekday (average per day)',
    'a device with nothing pruned reads as before, got ' + JSON.stringify(fresh.lab));
  // The bars are untouched in both states.
  assert.equal(fresh.bars.length, 7, 'seven weekday bars, got ' + JSON.stringify(fresh.bars));
  assert.deepEqual(old.bars, fresh.bars, 'the same days read the same in both, got ' + JSON.stringify(old.bars));
  console.log('PASS the weekday chart names its 100-day window when days were pruned');
});
