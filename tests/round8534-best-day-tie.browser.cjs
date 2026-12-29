/* Round 8534: the best day line named one day when two held the same watching.

   The walk kept the first day whose total beat the best so far, with a strict >, so two days with
   equal watching left the earlier one as "the" best day: two days at 15 min each read "Best day: Thu,
   May 13 . 15 min" while the other day held exactly the same. It is the third of this shape on the
   card tonight - the most replayed video (8530) and the peak hour (8532) were the other two - and it
   takes the same answer: a tie is counted and said, a single best day is still named by its date. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return dk(d); };
  await p.clock.install({ time: new Date(at) });

  const bestFor = async (days) => {
    const total = Object.keys(days).reduce((a, k) => a + days[k], 0);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 6, firstDay: Object.keys(a.days).sort()[0], videos: { dQw4w9WgXcQ: { secs: a.total, plays: 6, title: 'Alpha' } }, days: a.days, hours: { 20: a.total } }));
    }, { days, total });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(700);
    return p.evaluate(() => { const e = document.getElementById('statsBest'); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; });
  };

  const tie = await bestFor({ [ago(3)]: 900, [ago(1)]: 900, [ago(2)]: 300 });
  assert.ok(!/^Best day:/.test(tie), 'a tie named one day as the best: ' + tie);
  assert.ok(/Best days: 2 days · 15 min/.test(tie), 'a tie of two should be counted: ' + tie);

  const three = await bestFor({ [ago(4)]: 900, [ago(3)]: 900, [ago(1)]: 900 });
  assert.ok(/Best days: 3 days · 15 min/.test(three), 'a tie of three should be counted: ' + three);

  const one = await bestFor({ [ago(2)]: 900, [ago(1)]: 300 });
  assert.ok(/^Best day: /.test(one) && /· 15 min/.test(one), 'a single best day should still be named by its date: ' + one);

  console.log('BEST ' + JSON.stringify({ tie, three, one }));
  console.log('PASS 8534: a tie for best day is counted, and a single best day is still named by its date');
});
