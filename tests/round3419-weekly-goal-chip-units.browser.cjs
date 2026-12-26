const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 3600;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
  }, { total: 3600, plays: 2, videos: { dQw4w9WgXcQ: { secs: 3600, plays: 2, title: 'Test video' } }, days, hours: { 21: 3600 } });
  await boot();
  const out = await p.evaluate(() => ({
    weekly: [...document.querySelectorAll('#wgoalChips button')].map((b) => b.textContent),
    daily: [...document.querySelectorAll('#goalChips button')].map((b) => b.textContent),
    hrWord: window.T ? window.T('hr') : null
  }));
  const on = out.weekly.filter((t) => !/^बंद$/.test(t) && !/^Off$/.test(t));
  assert.equal(on.length, 4, 'four weekly goal chips besides Off, got ' + JSON.stringify(out.weekly));
  const wrong = on.filter((t) => !new RegExp('\\d+\\s*' + out.hrWord).test(t));
  assert.deepEqual(wrong, [], 'every weekly goal chip names the hour word the app uses ("' + out.hrWord + '"), got ' + JSON.stringify(out.weekly));
  assert.ok(!out.weekly.some((t) => /\d+h$/.test(t)), 'no chip keeps the English "3h" in Hindi, got ' + JSON.stringify(out.weekly));
  console.log('PASS the weekly goal chips read ' + JSON.stringify(out.weekly) + ' in Hindi');
});
