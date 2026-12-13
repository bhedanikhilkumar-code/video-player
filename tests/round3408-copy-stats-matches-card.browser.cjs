const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 40; i++) { const d = new Date(Date.now() - i * 86400000); const s = i % 4 === 0 ? 5400 : 1500; days[dk(d)] = s; total += s; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 40, videos: { dQw4w9WgXcQ: { secs: total, plays: 40, title: 'Test video' } }, days, hours: { 9: 3000, 21: 9000 } });
  await boot();
  const out = await p.evaluate(() => {
    window.__copied = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { window.__copied = t; return Promise.resolve(); } } });
    const ids = ['statsTotal', 'statsToday', 'statsYest', 'statsWeek', 'statsMonth', 'statsMonthCmp', 'statsPerPlay', 'statsBest', 'statsAvg', 'statsWend', 'statsSince', 'statsHoursSum', 'statsTopChan'];
    const shown = {};
    ids.forEach((i) => { const e = document.getElementById(i); if (e && !e.hidden && e.textContent.trim()) shown[i] = e.textContent.trim(); });
    document.getElementById('statsCopyBtn').click();
    return shown;
  });
  await p.waitForTimeout(300);
  const text = await p.evaluate(() => window.__copied);
  assert.ok(text && text.length > 40, 'the stats were copied, got ' + JSON.stringify(text));
  const keys = Object.keys(out);
  assert.ok(keys.length >= 8, 'the card shows several summary lines, got ' + keys.length);
  // Round 9026: the card breaks a line with a non-breaking space so a figure and its unit do not split,
  // and the copy turns every run of whitespace into one space. Comparing the card's raw text asked the
  // copied file to carry that nbsp, so the two lines that use one read as missing from a copy that had
  // them word for word. The comparison folds whitespace the same way the copy does; the line still has
  // to appear whole.
  const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
  const missing = keys.filter((k) => text.indexOf(flat(out[k])) === -1);
  assert.deepEqual(missing.map((k) => k + ': ' + out[k]), [], 'every summary line on the card is in the copied text');
  console.log('PASS the copied stats carry the same summary lines as the card (' + keys.length + ' lines)');
});
