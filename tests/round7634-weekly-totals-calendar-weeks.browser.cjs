const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // New York, 00:30 on the Monday after the clocks went forward. A week start built by subtracting
  // seven days of milliseconds lands an hour off, so the days of that week no longer match it.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await p.clock.install({ time: new Date('2027-03-15T04:30:00Z') });
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 2, firstDay: '2027-01-01', videos: { aaaaaaaaaaa: { secs: 1800, plays: 2, title: 'A' } }, days: { '2027-03-13': 900, '2027-03-15': 900 }, hours: { 20: 1800 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const card = document.getElementById('weeklyCard'); if (card && !card.open) card.open = true;
    await new Promise((r) => setTimeout(r, 400));
    const bars = document.getElementById('wkBars');
    return { hidden: bars.hidden, aria: bars.getAttribute('aria-label') || '', titles: Array.from(bars.querySelectorAll('div > div')).map((e) => e.title || '').filter(Boolean), main: (document.getElementById('wkMain') || {}).textContent || '' };
  });

  // Round 7634: the eight weeks are calendar weeks, and two days of watching in two different weeks
  // are two days - the card drew nothing at all and said there was not enough watching.
  console.log('weekly card: hidden=' + out.hidden + ' | aria "' + out.aria + '" | tooltips ' + JSON.stringify(out.titles) + ' | main "' + out.main + '"');
  assert.equal(out.hidden, false, 'the card draws its weeks, got ' + JSON.stringify(out.main));
  assert.ok(!/Not enough watching/.test(out.main), 'two watched days are enough, got ' + JSON.stringify(out.main));
  assert.ok(/Mar 8 15 min/.test(out.aria), 'the week of the 8th holds the 13th, got ' + JSON.stringify(out.aria));
  assert.ok(/Mar 15 15 min/.test(out.aria), 'the week of the 15th holds the 15th, got ' + JSON.stringify(out.aria));
  // Empty weeks say the app's own words for nothing watched, not "0 sec".
  assert.ok(!/0 sec/.test(out.aria), 'no week reads 0 sec, got ' + JSON.stringify(out.aria));
  assert.ok(/No watching/.test(out.aria), 'an empty week says No watching, got ' + JSON.stringify(out.aria));
  assert.ok(!out.titles.some((t) => /0 sec/.test(t)), 'nor in a bar tooltip, got ' + JSON.stringify(out.titles));
});
