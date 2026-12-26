const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // New York, 00:30 on the morning after the clocks went forward. The calendar grid was built by
  // subtracting whole weeks of milliseconds from local midnight, which lands an hour off.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await p.clock.install({ time: new Date('2027-03-15T04:30:00Z') });
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 3, firstDay: '2026-12-01', videos: { aaaaaaaaaaa: { secs: 1800, plays: 3, title: 'A' } }, days: { '2027-03-13': 900, '2027-03-14': 600, '2027-03-15': 300 }, hours: { 20: 1800 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const wd = Array.from(document.querySelectorAll('#statsCal .stats-cal-wd')).map((e) => e.textContent);
    const cells = Array.from(document.querySelectorAll('#statsCal i')).map((e) => e.title || '');
    return { wd, cells };
  });

  // Round 7626: the grid is Monday-first in whole calendar days, so a clock change cannot shift it.
  console.log('calendar weekday row ' + JSON.stringify(out.wd) + ' | first squares ' + JSON.stringify(out.cells.slice(0, 3)) + ' | last squares ' + JSON.stringify(out.cells.slice(-3)) + ' | ' + out.cells.length + ' squares');
  assert.deepEqual(out.wd, ['M', 'T', 'W', 'T', 'F', 'S', 'S'], 'the weekday column starts on Monday, got ' + JSON.stringify(out.wd));
  assert.match(out.cells[0], /^Mon, Dec 14/, 'the first square is a Monday, got ' + JSON.stringify(out.cells.slice(0, 3)));
  assert.ok(out.cells.some((t) => /^Sun, Mar 14: 10 min$/.test(t)), 'yesterday keeps its square and its time, got ' + JSON.stringify(out.cells.slice(-3)));
  assert.match(out.cells[out.cells.length - 1], /^Mon, Mar 15/, 'the grid ends on today, got ' + JSON.stringify(out.cells.slice(-2)));
});
