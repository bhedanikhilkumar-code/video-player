const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const run = async (days, first, total) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 5, firstDay: s.first, videos: { aaaaaaaaaaa: { secs: s.total, plays: 5, title: 'A' } }, days: s.days, hours: { 21: s.total } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    }, { days, first, total });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(350);
    return p.evaluate(() => { const e = document.getElementById('statsSince'); return { text: e.textContent.trim(), hidden: e.hidden }; });
  };
  // a long history: 120 watched days, first tracked 119 days ago
  const longDays = {}; for (let i = 0; i < 120; i++) longDays[dk(new Date(now.getTime() - i * 86400000))] = 600;
  const long = await run(longDays, dk(new Date(now.getTime() - 119 * 86400000)), 72000);
  assert.ok(!long.hidden, 'the line shows, got ' + JSON.stringify(long));
  const m = /(\d+) days with watching/.exec(long.text);
  assert.ok(m, 'the count is in the line, got "' + long.text + '"');
  assert.ok(Number(m[1]) <= 100, 'the count never exceeds the window it names, got "' + long.text + '"');
  assert.match(long.text, /in the last 100 days/, 'a trimmed history says the window, got "' + long.text + '"');
  // a first day that held less than a second is not a trim
  const fracDays = { [dk(now)]: 90.6, [dk(new Date(now.getTime() - 86400000))]: 61.5, [dk(new Date(now.getTime() - 2 * 86400000))]: 0.4 };
  const frac = await run(fracDays, dk(new Date(now.getTime() - 2 * 86400000)), 152.1);
  assert.ok(!/in the last 100 days/.test(frac.text), 'nothing was trimmed, so it claims no window, got "' + frac.text + '"');
  assert.match(frac.text, /2 days with watching/, 'it counts the days that hold watching, got "' + frac.text + '"');
  // a short history is unchanged
  const shortDays = {}; for (let i = 0; i < 12; i++) shortDays[dk(new Date(now.getTime() - i * 86400000))] = 900;
  const short = await run(shortDays, dk(new Date(now.getTime() - 11 * 86400000)), 10800);
  assert.match(short.text, /12 days with watching$/, 'a short history reads as before, got "' + short.text + '"');
  assert.doesNotMatch(short.text, /100 days/, 'and claims no window, got "' + short.text + '"');
});
