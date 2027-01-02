const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 10800;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: 60, weekGoalMin: 300 }));
  }, { total: 10800, plays: 3, videos: { dQw4w9WgXcQ: { secs: 10800, plays: 3, title: 'Test video' } }, days, hours: { 21: 10800 } });
  await boot();
  const card = await p.evaluate(() => ({
    daily: document.getElementById('goalStatus').textContent,
    weekly: document.getElementById('wgoalStatus').textContent
  }));
  const text = await p.evaluate(() => {
    window.__blobText = null;
    const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    return window.__blobText;
  });
  assert.ok(text && text.length > 40, 'the text file was built');
  assert.ok(card.daily && card.daily.length > 5, 'the card shows the daily goal line');
  assert.ok(text.indexOf(card.daily) !== -1, 'the saved file carries the daily goal line the card shows ("' + card.daily + '")');
  assert.ok(card.weekly && card.weekly.length > 5, 'the card shows the weekly goal line');
  assert.ok(text.indexOf(card.weekly) !== -1, 'the saved file carries the weekly goal line the card shows ("' + card.weekly + '")');
  console.log('PASS the saved text file carries the goal lines the card shows');
});
