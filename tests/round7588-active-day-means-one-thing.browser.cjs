const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Four days with watching: a 20-second day in April, an hour and a 20-second day and a 1-second
  // day in May. A fifth day has 0.4 s, under a whole second, so the panel calls it "No watching".
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const days = { '2027-04-20': 20, '2027-05-10': 3600, '2027-05-11': 20, '2027-05-12': 1, '2027-05-13': 0.4 };
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 5, firstDay: '2027-04-01', videos: { aaaaaaaaaaa: { secs: s.total, plays: 5, title: 'A' } }, days: s.days, hours: { 20: s.total } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { days, total: 3641.4 });
  await p.setViewportSize({ width: 390, height: 1400 });
  await boot();
  const t = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
    return { insight: g('statsInsight'), last: g('statsLastMonth'), since: g('statsSince') };
  });

  // Round 7588: the insight averaged only the days with 30 seconds or more, while the panel counts
  // any day with watching as an active day - the Last month line called a 20-second day "1 active
  // day" and the since line counted four days with watching, on the same panel, under the same word.
  console.log('active day panel: since "' + t.since + '" | last month "' + t.last + '" | insight "' + t.insight + '"');
  assert.match(t.since, /4 days with watching/, 'the panel counts four days with watching, got ' + JSON.stringify(t.since));
  assert.match(t.last, /1 active day\b/, 'a 20-second day is an active day on the Last month line, got ' + JSON.stringify(t.last));
  assert.match(t.insight, /Average per active day: 15 min\b/, 'the average divides by those same four days, got ' + JSON.stringify(t.insight));
  assert.ok(!/Average per active day: 1 hr/.test(t.insight), 'it no longer averages the hour day alone, got ' + JSON.stringify(t.insight));
});
