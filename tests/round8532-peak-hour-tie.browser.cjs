/* Round 8532: the peak hour line named one hour when two were tied.

   The line walked the 24 buckets keeping the first hour whose value beat the best so far, with a
   strict >, so two hours holding exactly the same watching left the earlier one as "the" peak: with
   8 PM and 9 PM both at 5 min the card read "Peak hour: 8 PM · 50%" while the chart beside it showed
   two bars of the same height. Same shape as the most replayed tie (round 8530) on the same card, and
   the same answer: count the tie and say so, in the app's own words. A clear peak still names its hour. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = (() => { const d = new Date(at); d.setHours(0, 0, 0, 0); return dk(d); })();
  await p.clock.install({ time: new Date(at) });

  const peakFor = async (hours) => {
    const total = Object.keys(hours).reduce((a, k) => a + hours[k], 0);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      const days = {}; days[a.today] = a.total;
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 4, firstDay: a.today, videos: { dQw4w9WgXcQ: { secs: a.total, plays: 4, title: 'Alpha' } }, days, hours: a.hours }));
    }, { hours, total, today });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(700);
    return p.evaluate(() => { const e = document.getElementById('statsPeakHour'); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; });
  };

  const tie = await peakFor({ 20: 300, 21: 300 });
  assert.ok(/Peak hours/.test(tie), 'a tie named one hour as the peak: ' + tie);
  assert.ok(/8 PM/.test(tie) && /9 PM/.test(tie), 'both tied hours should be named: ' + tie);
  assert.ok(/50% each/.test(tie), 'a tie should say the share is per hour: ' + tie);

  const single = await peakFor({ 20: 300, 21: 100 });
  assert.ok(/Peak hour: 8 PM · 75%/.test(single), 'a clear peak should still name its hour and share: ' + single);

  const three = await peakFor({ 8: 120, 9: 120, 10: 120 });
  assert.ok(/Peak hours/.test(three) && /33% each/.test(three), 'a three-way tie should be counted: ' + three);

  console.log('PEAK ' + JSON.stringify({ tie, single, three }));
  console.log('PASS 8532: a tie for peak hour is counted and named, and a clear peak still names its hour');
});
