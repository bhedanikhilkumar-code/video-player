const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const long = 'Ek bahut hi lamba video title jo poore panel me nahi samaata aur teen line me toot jaata hai phir bhi kuch bacha rehta hai';
  const days = { [dk(new Date())]: 7200 };
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { st: { total: 10800, plays: 6, videos: { a: { secs: 7200, plays: 4, title: long }, b: { secs: 3600, plays: 2, title: 'Chhota title' } }, days, hours: { 20: 10800 } } });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
  await p.waitForTimeout(350);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#statsList li')].map((li) => {
    const btn = li.querySelector('.lib-open');
    const nums = li.querySelector('.stats-li-nums');
    const b = btn.getBoundingClientRect();
    const n = nums ? nums.getBoundingClientRect() : null;
    return {
      text: li.textContent.trim().slice(0, 40),
      nums: nums ? nums.textContent.trim() : null,
      visible: !!(n && n.width > 0 && n.height > 0 && n.bottom <= b.bottom + 1 && n.top >= b.top - 1),
      rowHeight: Math.round(b.height)
    };
  }));
  assert.equal(rows.length, 2, 'both watched videos are listed, got ' + rows.length);
  assert.equal(rows[0].nums, '2 hr · 4 plays', 'the long titled row carries its time and plays, got ' + JSON.stringify(rows[0].nums));
  assert.ok(rows[0].visible, 'the numbers stay inside the row for a long title, got ' + JSON.stringify(rows[0]));
  assert.ok(rows[0].rowHeight <= 80, 'a long title still takes two lines, not more, got ' + rows[0].rowHeight);
  assert.equal(rows[1].nums, '1 hr · 2 plays', 'the short titled row keeps its numbers, got ' + JSON.stringify(rows[1].nums));
  assert.ok(rows[1].visible, 'the short row keeps its numbers visible');
  console.log('PASS the top videos keep their time and play count beside a long title');
});
