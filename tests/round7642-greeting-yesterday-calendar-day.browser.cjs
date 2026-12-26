const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // New York, 23:30 on the 25 hour day the clocks go back. "Yesterday" was found by subtracting
  // 24 hours of milliseconds, which lands on today again, so the greeting named today's time.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await p.clock.install({ time: new Date('2026-11-02T04:30:00Z') }); // Nov 1, 23:30 EST
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 4200, plays: 4, firstDay: '2026-10-30', videos: { aaaaaaaaaaa: { secs: 4200, plays: 4, title: 'A' } }, days: { '2026-10-30': 300, '2026-10-31': 600, '2026-11-01': 3600 }, hours: { 20: 4200 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const line = await p.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 500));
    const e = document.getElementById('greetLine296');
    return e ? e.textContent.replace(/\s+/g, ' ').trim() : '(missing)';
  });

  // Round 7642: yesterday is the calendar day before today, whatever the clock did overnight.
  console.log('greeting line: "' + line + '"');
  assert.match(line, /Yesterday you watched 10 min/, 'the greeting names yesterday\'s own time, got ' + JSON.stringify(line));
});
