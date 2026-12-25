const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-16T12:00:00Z') });
  await p.setViewportSize({ width: 390, height: 1200 });
  await p.evaluate(() => {
    // Today watched, the 14th day back watched a little, everything between them empty.
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 610, plays: 2, firstDay: '2027-05-03', videos: { aaaaaaaaaaa: { secs: 610, plays: 2, title: 'A' } }, days: { '2027-05-16': 600, '2027-05-03': 10 }, hours: { 20: 610 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await boot();
  const bars = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const card = document.getElementById('trendCard'); if (card) card.open = true;
    await new Promise((r) => setTimeout(r, 500));
    return Array.from(document.querySelectorAll('#trendBars .tr-b')).map((c) => ({ h: c.querySelector('i').style.height, t: c.querySelector('i').title }));
  });

  // Round 7647: every bar in the two-week trend drew at least 4px, so a day with no watching looked
  // like a day with a few seconds - the defect round 3405 removed from the hour chart and the week
  // chart, still on this one. An empty day draws a flat baseline now.
  console.log('trend bars: ' + JSON.stringify(bars.map((b) => b.t + ' = ' + b.h)));
  assert.equal(bars.length, 14, 'fourteen bars, got ' + bars.length);
  const empty = bars.filter((b) => /No watching$/.test(b.t));
  assert.ok(empty.length === 12, 'twelve empty days, got ' + JSON.stringify(bars.map((b) => b.t)));
  assert.ok(empty.every((b) => b.h === '2px'), 'an empty day draws a flat baseline, got ' + JSON.stringify(empty.map((b) => b.h)));
  const small = bars.find((b) => /10 sec$/.test(b.t));
  assert.ok(small && small.h !== '2px', 'a day with ten seconds still draws a bar, got ' + JSON.stringify(small));
});
