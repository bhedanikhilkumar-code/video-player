const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // New York, 00:30 on the morning after the clocks went forward. Stepping back a day as 24 hours
  // lands an hour off, so the last-7-days grid skipped yesterday and the Yesterday line read the
  // day before it.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await p.clock.install({ time: new Date('2027-03-15T04:30:00Z') });
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 3, firstDay: '2027-03-01', videos: { aaaaaaaaaaa: { secs: 1800, plays: 3, title: 'A' } }, days: { '2027-03-13': 900, '2027-03-14': 600, '2027-03-15': 300 }, hours: { 20: 1800 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const bars = Array.from(document.querySelectorAll('#statsDays .stats-bar, #statsDays i')).map((e) => e.title || e.getAttribute('aria-label') || '').filter(Boolean);
    const yest = document.getElementById('statsYest');
    return { bars, yest: yest && !yest.hidden ? yest.textContent.replace(/\s+/g, ' ').trim() : '(hidden)' };
  });

  // Round 7622: the seven days are calendar days, whatever the clocks did.
  const dates = out.bars.map((t) => (t.match(/^[A-Za-z]+, ([A-Z][a-z]{2} \d+)/) || [])[1]).filter(Boolean);
  console.log('day chart dates ' + JSON.stringify(dates) + ' | bar titles ' + JSON.stringify(out.bars) + ' | yesterday line "' + out.yest + '"');
  assert.deepEqual(dates, ['Mar 9', 'Mar 10', 'Mar 11', 'Mar 12', 'Mar 13', 'Mar 14', 'Mar 15'], 'the chart lists seven calendar days ending today, got ' + JSON.stringify(out.bars));
  assert.ok(out.bars.some((t) => /^Sunday, Mar 14: 10 min$/.test(t)), 'yesterday keeps its own day, got ' + JSON.stringify(out.bars));
  assert.match(out.yest, /^Yesterday: 10 min/, 'the Yesterday line reads the 14th, got ' + JSON.stringify(out.yest));
});
