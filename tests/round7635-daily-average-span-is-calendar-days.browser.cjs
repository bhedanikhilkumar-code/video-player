const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // New York, 00:30 on the morning after the clocks went forward. Tracking began on 1 March, so
  // today is the fifteenth day of the span; a duration divided by 24 hours loses the hour and the
  // line named fourteen.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await p.clock.install({ time: new Date('2027-03-15T04:30:00Z') });
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 2, firstDay: '2027-03-01', videos: { aaaaaaaaaaa: { secs: 1800, plays: 2, title: 'A' } }, days: { '2027-03-13': 900, '2027-03-15': 900 }, hours: { 20: 1800 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const e = document.getElementById('statsAvg');
    return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)';
  });

  // Round 7635: the day count beside the daily average is the span the average covers, and it is
  // calendar days - 1 March to 15 March is fifteen of them whatever the clocks did.
  // Round 8544 names the date the span starts from ("15 days since Mar 1, 2027"), so the span is no longer
  // a bare count; the count is still fifteen calendar days, which is what this test is about.
  console.log('daily average line: "' + out + '"');
  assert.match(out, /^Daily average: \d+ min \u00b7 15 days since Mar 1, 2027$/, 'the span is fifteen calendar days, got ' + JSON.stringify(out));
  assert.ok(!/14 days/.test(out), 'and not fourteen, got ' + JSON.stringify(out));
});
