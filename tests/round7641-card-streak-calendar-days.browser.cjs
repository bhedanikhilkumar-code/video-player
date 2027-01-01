const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // New York, 23:30 on the day the clocks went back - a 25 hour day. Stepping the streak back by
  // 24 hours of milliseconds lands on the same calendar day again, so the run counted today twice.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await p.clock.install({ time: new Date('2026-11-02T04:30:00Z') }); // Nov 1, 23:30 EST
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 3, firstDay: '2026-10-30', videos: { aaaaaaaaaaa: { secs: 1800, plays: 3, title: 'A' } }, days: { '2026-10-30': 600, '2026-10-31': 600, '2026-11-01': 600 }, hours: { 20: 1800 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const draw = (id) => p.evaluate(async (id) => {
    window.__drawn = [];
    if (!window.__hooked7641) {
      window.__hooked7641 = true;
      const orig = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (t) { try { window.__drawn.push(String(t)); } catch (e) {} return orig.apply(this, arguments); };
    }
    const b = document.getElementById(id); if (b) b.click();
    await new Promise((r) => setTimeout(r, 500));
    return window.__drawn.filter((t) => /in a row/.test(t));
  }, id);

  const week = await draw('weekCardBtn');
  const month = await draw('monthCardBtn294');

  // Round 7641: both cards step the streak in whole calendar days, so a clock change cannot make
  // the shared picture claim a longer run than the app's own streak.
  // The cards draw "days watched in a row" (index.html:90315 and :51992): the run they count is a run of
  // days with watching on them, and the longer phrase says so. This test pinned the shorter one.
  console.log('streak lines drawn: week ' + JSON.stringify(week) + ' | month ' + JSON.stringify(month));
  assert.deepEqual(week, ['3 days watched in a row'], 'the week card names a three day run, got ' + JSON.stringify(week));
  assert.deepEqual(month, ['3 days watched in a row'], 'the month card names a three day run, got ' + JSON.stringify(month));
});
