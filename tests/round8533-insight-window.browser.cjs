/* Round 8533: the insights average said "in the last 100 days" while averaging every stored day.

   The line reads vp-stats.v1 straight out of storage and averaged every day key it found, while the
   note beside it is only printed when the first tracked day is older than the 100-day window - and the
   rest of the panel averages the days the device keeps. Stored days older than the window survive:
   pruneDays() trims the in-memory copy the card draws from, not what is on disk. So a device that
   comes back after a long break reads an average over days the note has just said are not in it.

   Measured with 34 days inside the window at 60 s each and 6 days outside it at an hour each: the line
   read "Average per active day: 10 min in the last 100 days" - the all-days figure - where the days
   the note names average one minute. The average now covers the same days the note names. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return dk(d); };
  await p.clock.install({ time: new Date(at) });

  const days = {};
  for (let i = 0; i < 100; i += 3) days[ago(i)] = 60;          // 34 days inside the window, a minute each
  for (let i = 102; i < 120; i += 3) days[ago(i)] = 3600;      // 6 days outside it, an hour each
  const total = Object.keys(days).reduce((a, k) => a + days[k], 0);

  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 40, firstDay: a.firstDay, videos: { dQw4w9WgXcQ: { secs: a.total, plays: 40, title: 'Alpha' } }, days: a.days, hours: { 20: a.total } }));
  }, { days, total, firstDay: ago(119) });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(900);

  const out = await p.evaluate(() => {
    const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
    return { insight: g('statsInsight'), since: g('statsSince') };
  });

  assert.ok(/in the last 100 days/.test(out.insight), 'the note should still be there for a history older than the window: ' + out.insight);
  assert.ok(/Average per active day: 1 min/.test(out.insight), 'the average should cover the days the note names, not every stored day: ' + out.insight);
  assert.ok(/34 days with watching in the last 100 days/.test(out.since), 'the since line should still count the window: ' + out.since);

  console.log('INSWIN ' + JSON.stringify(out));
  console.log('PASS 8533: the insights average covers the same days the window note names');
});
