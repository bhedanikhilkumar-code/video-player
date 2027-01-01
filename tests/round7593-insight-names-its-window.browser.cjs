const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Tracking began in January, but the device keeps only the last 100 days of day totals, so the
  // insights average is taken over the days still on the device while the total above it is every
  // second ever counted.
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  // Round 8510: the kept window is exactly 100 days (today back to 99 days ago), so the boundary day
  // this fixture seeds moved from 4 February to 5 February. Five days with watching, 26 min average.
  const days = { '2027-02-05': 600, '2027-03-10': 3600, '2027-04-20': 1200, '2027-05-13': 1800, '2027-05-15': 600 };
  const seed = (d, firstDay, total) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 12, firstDay: s.firstDay, videos: { aaaaaaaaaaa: { secs: s.total, plays: 12, title: 'A' } }, days: s.days, hours: { 20: s.total } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { days: d, firstDay, total });
  const read = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 400));
      const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
      return { insight: g('statsInsight'), total: g('statsTotal'), since: g('statsSince') };
    });
  };

  await seed(days, '2027-01-10', 18000);
  const cut = await read();
  console.log('past the kept window: total "' + cut.total + '" | since "' + cut.since + '" | insight "' + cut.insight + '"');
  // Round 7593: the insights average is taken over the days the device still holds while the total
  // two lines above it counts every second ever watched, so the figure has to say which days it
  // covers - the same note rounds 3409, 7532 and 7534 put on the since, daily average and best day.
  assert.match(cut.total, /^5 hr watched/, 'the total is every second counted, got ' + JSON.stringify(cut.total));
  assert.match(cut.since, /5 days with watching in the last 100 days/, 'the since line names its window, got ' + JSON.stringify(cut.since));
  assert.match(cut.insight, /Average per active day: 26 min in the last 100 days/, 'the insights average names its window too, got ' + JSON.stringify(cut.insight));

  // A device that started inside the window averages the same days the total covers, so no note.
  await seed({ '2027-03-10': 3600, '2027-04-20': 1200, '2027-05-15': 600 }, '2027-03-10', 5400);
  const fresh = await read();
  console.log('inside the kept window: insight "' + fresh.insight + '"');
  assert.match(fresh.insight, /Average per active day: 30 min\b/, 'a whole-history average keeps its plain wording, got ' + JSON.stringify(fresh.insight));
  assert.ok(!/last 100 days/.test(fresh.insight), 'and carries no window note, got ' + JSON.stringify(fresh.insight));
});
