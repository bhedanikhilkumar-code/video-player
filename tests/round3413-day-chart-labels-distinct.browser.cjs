const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(Date.now() - i * 86400000); const s = 1200 + i * 60; days[dk(d)] = s; total += s; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 7, videos: { dQw4w9WgXcQ: { secs: total, plays: 7, title: 'Test video' } }, days, hours: { 21: total } });
  await boot();
  const labels = await p.evaluate(() => [...document.querySelectorAll('#statsDays .stats-day span')].map((e) => e.textContent));
  assert.equal(labels.length, 7, 'seven day labels are drawn, got ' + JSON.stringify(labels));
  assert.equal(new Set(labels).size, 7, 'every day of the week has its own label, got ' + JSON.stringify(labels));
  const wday = await p.evaluate(() => [...document.querySelectorAll('#statsWday .stats-day span')].map((e) => e.textContent));
  assert.equal(wday.length, 7, 'seven weekday labels are drawn, got ' + JSON.stringify(wday));
  assert.equal(new Set(wday).size, 7, 'every weekday has its own label, got ' + JSON.stringify(wday));
  // Hindi keeps its own short weekday names, which must also be seven distinct labels
  await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1')); pr.lang = 'hi'; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); });
  await boot();
  const hi = await p.evaluate(() => ({
    week: [...document.querySelectorAll('#statsDays .stats-day span')].map((e) => e.textContent),
    wday: [...document.querySelectorAll('#statsWday .stats-day span')].map((e) => e.textContent)
  }));
  assert.equal(new Set(hi.week).size, 7, 'the Hindi last-7-days labels are distinct, got ' + JSON.stringify(hi.week));
  assert.equal(new Set(hi.wday).size, 7, 'the Hindi weekday labels are distinct, got ' + JSON.stringify(hi.wday));
  console.log('PASS the charts label all seven days distinctly: ' + labels.join(' ') + ' / hindi ' + hi.week.join(' '));
});
