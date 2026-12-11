// Round 8508: the This week line compared the same weekdays of last week even when those days came
// before the device started tracking - a phone that began on a Wednesday read "100% more than last
// week" against days it had never seen. A weekday is compared only when last week's one was tracked,
// and the comparison names the days it covers when that is fewer than the week so far.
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
      const e = document.getElementById('statsWeek');
      return [].map.call(e.querySelectorAll('.vp-piece3469'), (n) => n.textContent);
    });
  };
  const dow = (new Date().getDay() + 6) % 7;
  // Tracking began nine days ago, so last week's early weekdays were never seen. Both weeks hold the
  // same three tracked weekdays at 20 min each, so the honest answer is "same as last week".
  const part = await seed(ago(9));
  assert.equal(part[0], 'This week: 2 hr', 'the week total is the calendar week, got ' + JSON.stringify(part));
  const trackedInBoth = Math.min(dow + 1, 3);
  assert.equal(part[1], 'same as last week (' + trackedInBoth + ' ' + (trackedInBoth === 1 ? 'day' : 'days') + ')',
    'the comparison covers only the weekdays both weeks tracked, and says so, got ' + JSON.stringify(part));

  // A device that has been tracking for weeks compares the whole week so far, with no day note.
  const whole = await seed(ago(40));
  assert.equal(whole[1], '100% more than last week', 'a fully tracked week needs no note, got ' + JSON.stringify(whole));
  console.log('PASS the week comparison skips days before tracking began and names its span');
});
