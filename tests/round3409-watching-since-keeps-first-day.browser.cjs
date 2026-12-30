const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 130; i += 3) { const d = new Date(Date.now() - i * 86400000); days[dk(d)] = 1800; total += 1800; }
  const firstEver = new Date(Date.now() - 129 * 86400000);
  const firstEverKey = dk(firstEver);
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 40, videos: { dQw4w9WgXcQ: { secs: total, plays: 40, title: 'Test video' } }, days, hours: { 21: total }, firstDay: firstEverKey });
  await boot();
  const out = await p.evaluate(() => {
    const el = document.getElementById('statsSince');
    return { text: el.textContent, hidden: el.hidden };
  });
  assert.ok(!out.hidden && out.text, 'the Watching since line is shown, got ' + JSON.stringify(out));
  const wantDate = firstEver.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  assert.ok(out.text.indexOf(wantDate) !== -1, 'it still says when watching started (' + wantDate + '), got "' + out.text + '"');
  assert.match(out.text, /in the last 100 days/, 'and says the day totals only cover the last 100 days, got "' + out.text + '"');
  // an install with history but no first day recorded keeps its oldest day instead of stamping today
  const days2 = {}; for (let i = 0; i < 12; i++) { const d = new Date(Date.now() - i * 86400000); days2[dk(d)] = 900; }
  const oldest2 = new Date(Date.now() - 11 * 86400000);
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  }, { total: 10800, plays: 12, videos: { dQw4w9WgXcQ: { secs: 10800, plays: 12, title: 'Test video' } }, days: days2, hours: { 21: 10800 } });
  await boot();
  const out2 = await p.evaluate(() => document.getElementById('statsSince').textContent);
  assert.ok(out2.indexOf(oldest2.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })) !== -1, 'a device with history and no recorded first day keeps its oldest day, got "' + out2 + '"');
  assert.ok(!/in the last 100 days/.test(out2), 'and claims no trimming when nothing was trimmed, got "' + out2 + '"');
  console.log('PASS Watching since keeps the first tracked day after old day totals are trimmed');
});
