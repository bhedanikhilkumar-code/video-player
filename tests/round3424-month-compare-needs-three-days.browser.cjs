const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {};
  days[dk(new Date(2026, 11, 1))] = 1800;   // Dec 1
  days[dk(new Date(2026, 10, 1))] = 3600;   // Nov 1
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 5400, plays: 2, videos: { dQw4w9WgXcQ: { secs: 5400, plays: 2, title: 'Test video' } }, days, hours: { 21: 5400 } });
  await boot();
  // first day of a month: a single day is no comparison, so the line stays away
  await p.addInitScript(() => {
    const R = Date, F = new R(2026, 11, 1, 12, 0, 0).getTime();
    window.Date = class extends R { constructor(...a) { if (!a.length) super(F); else super(...a); } static now() { return F; } };
  });
  await boot();
  const first = await p.evaluate(() => { const el = document.getElementById('statsMonthCmp'); return { hidden: el.hidden, text: el.textContent }; });
  assert.equal(first.hidden, true, 'on the 1st the month comparison is not shown, got "' + first.text + '"');
  assert.ok(!/1-1/.test(first.text), 'and nothing reads "November 1-1", got "' + first.text + '"');
  // on the 5th it comes back
  await p.addInitScript(() => {
    const R = Date, F = new R(2026, 11, 5, 12, 0, 0).getTime();
    window.Date = class extends R { constructor(...a) { if (!a.length) super(F); else super(...a); } static now() { return F; } };
  });
  await p.evaluate((s) => localStorage.setItem('vp-stats.v1', JSON.stringify(s)), { total: 5400, plays: 2, videos: { dQw4w9WgXcQ: { secs: 5400, plays: 2, title: 'Test video' } }, days: Object.assign({}, days, { [dk(new Date(2026, 11, 4))]: 1800 }), hours: { 21: 5400 } });
  await boot();
  const fifth = await p.evaluate(() => { const el = document.getElementById('statsMonthCmp'); return { hidden: el.hidden, text: el.textContent }; });
  assert.equal(fifth.hidden, false, 'by the 5th the comparison is shown again');
  assert.match(fifth.text, /November 1-5/, 'and names the days it compares, got "' + fifth.text + '"');
  console.log('PASS the month comparison waits until the month has a few days to compare');
});
