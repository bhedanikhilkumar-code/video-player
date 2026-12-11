const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-16T20:30:00Z') });
  await p.setViewportSize({ width: 390, height: 1400 });
  const run = async (lastWeek, beforeWeek) => {
    await p.evaluate((s) => {
      const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const back = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
      const days = {};
      for (let i = 0; i < 7; i++) days[dk(back(i))] = Math.floor(s.lastWeek / 7);
      for (let i = 7; i < 14; i++) days[dk(back(i))] = Math.floor(s.beforeWeek / 7);
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.lastWeek + s.beforeWeek, plays: 20, firstDay: dk(back(30)), videos: { aaaaaaaaaaa: { secs: s.lastWeek + s.beforeWeek, plays: 20, title: 'A' } }, days, hours: { 20: s.lastWeek + s.beforeWeek } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
    }, { lastWeek, beforeWeek });
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const card = document.getElementById('trendCard'); if (card) card.open = true;
      await new Promise((r) => setTimeout(r, 500));
      const e = document.getElementById('trendSum');
      return e ? e.textContent.replace(/\s+/g, ' ').trim() : '(missing)';
    });
  };

  // A minute less than the seven days before: 28 hr against 28 hr 1 min.
  const line = await run(100800, 100860);
  // Round 7651: the card printed "(0%)" over two figures a minute apart - the same defect round 7643
  // removed from the week and month lines, still here on the card that computes its own percentage.
  assert.ok(!/\(0%\)/.test(line), 'the comparison never says 0% over figures that differ, got ' + JSON.stringify(line));
  assert.match(line, /\(-<1%\)/, 'it says under one percent, with the direction, got ' + JSON.stringify(line));

  // Identical weeks still read 0%, which is true.
  const same = await run(100800, 100800);
  assert.match(same, /\(0%\)/, 'equal weeks still read 0%, got ' + JSON.stringify(same));
});
