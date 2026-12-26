const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 3600;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
  }, { total: 3600, plays: 2, videos: { dQw4w9WgXcQ: { secs: 3600, plays: 2, title: 'Test video' } }, days, hours: { 0: 600, 6: 1200, 18: 1800 } });
  await boot();
  const out = await p.evaluate(() => {
    const cols = [...document.querySelectorAll('#statsHours .stats-hour')];
    return {
      labels: cols.map((c) => c.querySelector('span').textContent).filter(Boolean),
      titles: cols.map((c) => c.querySelector('i').title).filter((t) => /[0-9]/.test(t))
    };
  });
  assert.ok(out.labels.length >= 3, 'the hour chart labels a few hours, got ' + JSON.stringify(out.labels));
  const english = out.labels.filter((l) => /\b(am|pm|AM|PM)\b/.test(l));
  assert.deepEqual(english, [], 'no Hindi label falls back to English am/pm, got ' + JSON.stringify(out.labels));
  assert.ok(out.labels.some((l) => /रात|सुबह|दोपहर|शाम/.test(l)), 'the labels use the Hindi day words, got ' + JSON.stringify(out.labels));
  const badTitles = out.titles.filter((t) => /\b(am|pm)\b/i.test(t));
  assert.deepEqual(badTitles, [], 'the hour tooltips use the Hindi day words too, got ' + JSON.stringify(out.titles.slice(0, 4)));
  console.log('PASS the hour chart reads in Hindi: ' + JSON.stringify(out.labels));
});
