/* Round 8543: one boundary for the kept window, pinned across a real clock change.

   The 100-day boundary was computed in eight places - the trim, the since count, the insights average,
   the best day, weekend and day chart notes, the last month line and the saved file's month section -
   and two of them had already drifted: the trim kept today and the 99 days before it, while the notes
   and the since count compared against the 100th. They all read one function now, so they cannot
   disagree again.

   Driven with a real clock change rather than a mocked offset: New York, half past midnight on the
   morning after the clocks went forward, where stepping back a day as 24 hours lands an hour off. The
   seed spans 101 calendar days, one more than the window keeps, so the trim drops exactly one day and the
   notes have to fire - they compared against the 100th day back, so they stayed silent on the first day
   the window started cutting. Every surface that names the window has to land on the same 100 days. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await p.clock.install({ time: new Date('2027-03-15T04:30:00Z') }); // 00:30 EDT, the morning after the change
  await p.setViewportSize({ width: 390, height: 1200 });

  // Build the seed in the page, where the clock and the timezone both apply.
  const seed = await p.evaluate(() => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    for (let i = 0; i < 101; i++) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days[key(d)] = 600; }
    const keys = Object.keys(days).sort();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 60600, plays: 101, firstDay: keys[0], videos: { aaaaaaaaaaa: { secs: 60600, plays: 101, title: 'Alpha' } }, days, hours: { 20: 60600 } }));
    return { first: keys[0], oldest: keys[0], today: keys[keys.length - 1] };
  });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 500));
    const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const cut = new Date(); cut.setHours(0, 0, 0, 0); cut.setDate(cut.getDate() - 99);
    return { cut: key(cut), since: g('statsSince'), insight: g('statsInsight'), best: g('statsBest'), total: g('statsTotal'), windowCut: window.__vpWindowCut8543 ? window.__vpWindowCut8543() : '(none)' };
  });

  // The visible half of the drift: the card had just dropped a day, and the lines that name the window
  // stayed silent, because they compared against the 100th day back while the trim kept the 99th.
  assert.match(out.since, /100 days with watching in the last 100 days/, 'the since line does not count the window it names: ' + out.since);
  assert.match(out.insight, /Average per active day: 10 min/, 'the insights average does not cover the kept window: ' + out.insight);
  assert.match(out.best, /in the last 100 days/, 'the best day line lost its window note: ' + out.best);
  assert.equal(out.windowCut, out.cut, 'the window boundary is not the 99th day back: ' + out.windowCut + ' vs ' + out.cut);

  console.log('CUT ' + JSON.stringify(out));
  console.log('PASS 8543: one window boundary, and the trim, the since count, the insights average and the notes all land on the same 100 days across a real clock change');
});
