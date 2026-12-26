const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Both videos were played again on May 14, so the history holds them under that day only - while
  // the day totals still remember the 15 minutes watched on May 10.
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const d14 = new Date('2027-05-14T21:00:00').getTime();
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1500, plays: 3, firstDay: '2027-05-10', videos: { aaaaaaaaaaa: { secs: 1200, plays: 2, title: 'A' }, bbbbbbbbbbb: { secs: 300, plays: 1, title: 'B' } }, days: { '2027-05-10': 900, '2027-05-14': 600 }, hours: { 20: 1500 } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'aaaaaaaaaaa', title: 'A', ts: s.d14 }, { id: 'bbbbbbbbbbb', title: 'B', ts: s.d14 }], favs: [], queue: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { d14 });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 350));
    document.getElementById('wrecapBtn').click();
    await new Promise((r) => setTimeout(r, 300));
    return document.getElementById('wrecapBox').value.split('\n');
  });

  // Round 7620: the day line counted the history rows only, so a day whose videos were played again
  // later read "Monday, May 10 - 15 min, 0 videos" - a day of watching reported as nothing watched.
  const day10 = out.find((l) => /^Monday, May 10/.test(l));
  console.log('week recap lines: ' + JSON.stringify(out));
  assert.ok(day10, 'the recap lists the day, got ' + JSON.stringify(out.slice(0, 6)));
  assert.equal(day10, 'Monday, May 10 - 15 min', 'a day with no listed videos shows its time alone, got ' + JSON.stringify(day10));
  assert.ok(!out.some((l) => /\b0 videos\b/.test(l)), 'no day claims nothing was watched while showing a time, got ' + JSON.stringify(out));
  const day14 = out.find((l) => /^Friday, May 14/.test(l));
  assert.equal(day14, 'Friday, May 14 - 10 min, 2 videos', 'a day with listed videos keeps its count, got ' + JSON.stringify(day14));
  assert.match(out[1], /^Watched: 25 min, 2 videos$/, 'the week total is unchanged, got ' + JSON.stringify(out[1]));
});
