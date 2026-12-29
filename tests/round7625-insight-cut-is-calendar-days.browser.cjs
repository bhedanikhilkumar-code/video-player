const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // New York, 00:30 on the morning after the clocks went forward. Tracking began on 4 December
  // 2026, one day before the 100-day window the panel keeps, so the insights average has to say so.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await p.clock.install({ time: new Date('2027-03-15T04:30:00Z') });
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 3, firstDay: '2026-12-04', videos: { aaaaaaaaaaa: { secs: 1800, plays: 3, title: 'A' } }, days: { '2027-03-13': 900, '2027-03-14': 600, '2027-03-15': 300 }, hours: { 20: 1800 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 450));
    const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
    return { insight: g('statsInsight'), since: g('statsSince') };
  });

  // Round 7625: the insights block built its 100-day cut from a 24-hour step, so in a zone that had
  // just changed its clocks the cut landed a day early and the note vanished for a device tracking
  // one day past the window - while the since line, which steps calendar days, still carried it.
  console.log('since "' + out.since + '" | insight "' + out.insight + '"');
  assert.match(out.since, /in the last 100 days/, 'the since line names its window, got ' + JSON.stringify(out.since));
  assert.match(out.insight, /Average per active day: \d+ min in the last 100 days/, 'the insights average names the same window, got ' + JSON.stringify(out.insight));
});
