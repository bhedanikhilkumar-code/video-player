const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const days = {};
  for (let i = 1; i <= 5; i++) { days[dk(new Date(now.getFullYear(), now.getMonth(), i))] = 1200; days[dk(new Date(now.getFullYear(), now.getMonth() - 1, i))] = 1800; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 9000, plays: 6, firstDay: s.first, videos: { dQw4w9WgXcQ: { secs: 9000, plays: 6, title: 'T' } }, days: s.days, hours: { 21: 3600, 9: 1500 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: 30, weekGoalMin: 300 }));
  }, { days, first: dk(new Date(now.getFullYear(), now.getMonth() - 1, 1)) });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  const card = await p.evaluate(() => {
    const ids = ['statsTotal', 'statsToday', 'statsYest', 'statsWeek', 'statsMonth', 'statsMonthCmp', 'statsLastMonth', 'statsPerPlay', 'statsBest', 'statsAvg', 'statsWend', 'statsSince', 'statsHoursSum', 'statsPeakHour', 'statsInsight', 'statsTopChan', 'goalStatus', 'wgoalStatus'];
    return ids.map((i) => document.getElementById(i)).filter((e) => e && !e.hidden && e.textContent.trim())
      .sort((a, b) => (a.compareDocumentPosition(b) & 4) ? -1 : 1)
      // Round 9029: folded the way the copy and the saved file fold, so a non-breaking space on the card
      // is not read as a line missing from the export (the same cause round 9026 fixed next door).
      .map((e) => String(e.textContent).replace(/\s+/g, ' ').trim());
  });
  assert.ok(card.length >= 10, 'the card shows several lines, got ' + card.length);
  const copyText = await p.evaluate(() => {
    window.__copied = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { window.__copied = t; return Promise.resolve(); } } });
    document.getElementById('statsCopyBtn').click();
    return true;
  });
  await p.waitForTimeout(300);
  const copied = (await p.evaluate(() => window.__copied)).split('\n').slice(1);
  assert.deepEqual(copied, card, 'the copied lines are in the card order');
  const file = await p.evaluate(() => {
    window.__blobText = null; const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    return window.__blobText;
  });
  const fileLines = file.split('\n');
  const shared = fileLines.filter((l) => card.indexOf(l) !== -1);
  const expected = card.filter((l) => shared.indexOf(l) !== -1);
  assert.equal(shared.length, card.length - 1, 'the saved file carries the card lines (the total line has its own label there), got ' + JSON.stringify(fileLines.slice(0, 20)));
  assert.deepEqual(shared, expected, 'the saved file lines are in the card order too');
});
