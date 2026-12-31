const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 10800;
  await p.evaluate((d) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 10800, plays: 3, videos: { dQw4w9WgXcQ: { secs: 10800, plays: 3, title: 'Test video' } }, days: d, hours: { 21: 10800 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: 60, weekGoalMin: 300 }));
  }, days);
  await boot();
  const out = await p.evaluate(() => {
    window.__copied = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { window.__copied = t; return Promise.resolve(); } } });
    document.getElementById('statsCopyBtn').click();
    return { insight: document.getElementById('statsInsight').textContent, weekly: document.getElementById('wgoalStatus').textContent };
  });
  await p.waitForTimeout(300);
  out.copied = await p.evaluate(() => window.__copied);
  assert.ok(out.copied, 'the copy chip produced text');
  assert.ok(out.insight.length > 10 && out.copied.split('\n').includes(out.insight), 'the copy carries the insights line the card shows ("' + out.insight + '"), got ' + JSON.stringify(out.copied));
  assert.ok(out.weekly.length > 5 && out.copied.split('\n').includes(out.weekly), 'the copy carries the weekly goal line the card shows ("' + out.weekly + '")');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the copied stats carry both lines the card shows: insights "' + out.insight.trim()
    + '" and weekly goal "' + out.weekly.trim() + '"');
});
