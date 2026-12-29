const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (firstDay, days) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 9000, plays: 6, firstDay: s.firstDay, videos: { aaaaaaaaaaa: { secs: 9000, plays: 6, title: 'A' } }, days: s.days, hours: { 20: 9000 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { firstDay, days });
  const line = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 400));
      const e = document.getElementById('statsWend');
      return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)';
    });
  };
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  await p.setViewportSize({ width: 390, height: 1200 });

  // Tracking began inside the kept window: the averages cover every day there is.
  await seed('2027-03-01', { '2027-05-08': 1800, '2027-05-15': 900, '2027-05-12': 600 });
  const inside = await line();
  console.log('weekend line inside the kept window: "' + inside + '"');
  assert.match(inside, /^Weekend vs weekday: /, 'the line shows, got ' + JSON.stringify(inside));
  assert.ok(!/last 100 days/.test(inside), 'a whole-history pair carries no window note, got ' + JSON.stringify(inside));

  // Tracking began in January, so the day totals behind the averages have been pruned.
  await seed('2027-01-10', { '2027-05-08': 1800, '2027-05-15': 900, '2027-05-12': 600 });
  const pruned = await line();
  console.log('weekend line past the kept window: "' + pruned + '"');
  // Round 7631: the four other windowed lines say which window they cover; this pair did not.
  assert.match(pruned, /in the last 100 days$/, 'the pruned pair names its window, got ' + JSON.stringify(pruned));
});
