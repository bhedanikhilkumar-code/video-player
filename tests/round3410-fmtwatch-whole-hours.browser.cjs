const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; const today = dk(new Date()); days[today] = 7200;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 7200, plays: 2, videos: { dQw4w9WgXcQ: { secs: 7200, plays: 2, title: 'Test video' } }, days, hours: { 21: 7200 } });
  await boot();
  const out = await p.evaluate(() => ({
    total: document.getElementById('statsTotal').textContent,
    today: document.getElementById('statsToday').textContent,
    best: document.getElementById('statsBest').textContent,
    list: document.getElementById('statsList').textContent
  }));
  assert.ok(!/0 min/.test(out.total), 'a whole number of hours does not read "0 min", got "' + out.total + '"');
  assert.match(out.total, /2 hr watched/, 'it reads "2 hr watched", got "' + out.total + '"');
  assert.ok(!/0 min/.test(out.today), 'the Today line does not read "0 min", got "' + out.today + '"');
  assert.ok(!/0 min/.test(out.best), 'the Best day line does not read "0 min", got "' + out.best + '"');
  assert.ok(!/0 min/.test(out.list), 'the video row does not read "0 min", got "' + out.list + '"');
  console.log('PASS whole hours read "2 hr", not "2 hr 0 min"');
});
