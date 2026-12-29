/* Round 8535: "You mostly watch in the morning" when the evening held exactly as much.

   The summary under the hour chart picked the first day part whose total beat the best so far, with a
   strict >, so two parts holding the same watching left the earlier one named as the habit: 50% in the
   morning and 50% in the evening read "You mostly watch in the morning. (50%)". It is the fourth of
   this shape tonight after the most replayed video (8530), the peak hour (8532) and the best day (8534),
   and it takes the same answer: a tie names the parts and says the share is per part, one part holding
   the watching is still named, and the spread sentence still covers a day with no clear part at all.

   The threshold stays the printed percentage (round 7522), so a tie only speaks when each part really
   holds that share - four parts at 25% still read as spread across the day. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = (() => { const d = new Date(at); d.setHours(0, 0, 0, 0); return dk(d); })();
  await p.clock.install({ time: new Date(at) });

  const sumFor = async (hours) => {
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
    return p.evaluate(() => { const e = document.getElementById('statsHoursSum'); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; });
  };

  const tie = await sumFor({ 8: 300, 20: 300 });
  assert.ok(!/mostly watch in the morning/.test(tie), 'a tie named one day part as the habit: ' + tie);
  assert.ok(/Mostly: morning, evening \(50% each\)/.test(tie), 'a tie should name both parts and the share each: ' + tie);

  const one = await sumFor({ 8: 400, 20: 100 });
  assert.ok(/You mostly watch in the morning\. \(80%\)/.test(one), 'one part holding the watching should still be named: ' + one);

  const spread = await sumFor({ 8: 100, 14: 100, 20: 100, 2: 100 });
  assert.ok(/spread across the day/.test(spread), 'four parts at a quarter each are still a spread: ' + spread);

  console.log('DAYPART ' + JSON.stringify({ tie, one, spread }));
  console.log('PASS 8535: a tie for the day part is named with its share each, one part is still named, and a spread still reads as spread');
});
