/* Round 8547: every line that counts plays names where they came from, and the audit of the three time
   lines that now include local watching.

   Round 8825 made stats.total include local watching while stats.plays counts YouTube plays only. The
   card's total says "4 YouTube plays" since then, and round 8546 made the average per play YouTube-only -
   but its count still read "4 plays", the same count named two ways on one card and the bare one now the
   less accurate. The three time lines are checked too, and they are correct as they stand: each says what
   it divides (per active day, per day since the first, min/day), so none of them needed a source word.
   No figure changes in this round. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-15T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  await p.evaluate(() => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    for (let i = 0; i < 40; i++) { const d = new Date('2027-05-15T20:30:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days[key(d)] = (d.getDay() === 0 || d.getDay() === 6) ? 1800 : 600; }
    const keys = Object.keys(days).sort();
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    // 60 min of total: 10 min of four YouTube plays plus 50 min of local watching, which has no per-video record.
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, plays: 4, firstDay: keys[0], videos: { aaaaaaaaaaa: { secs: 360, plays: 2, title: 'Alpha' }, bbbbbbbbbbb: { secs: 240, plays: 2, title: 'Beta' } }, days, hours: { 20: 3600 } }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; };
    return { total: g('statsTotal'), perPlay: g('statsPerPlay'), insight: g('statsInsight'), avg: g('statsAvg'), wend: g('statsWend') };
  });

  // The count on the average names its source, the way the total's does.
  assert.match(out.perPlay, /^Average per play: 3 min · 4 YouTube plays$/, 'the average per play counts plays without naming their source, got ' + JSON.stringify(out.perPlay));
  assert.match(out.total, /4 YouTube plays/, 'the total lost its source word: ' + JSON.stringify(out.total));
  // No bare play count is left on the card: every "N plays" is either "YouTube plays" or inside a video row.
  assert.ok(!/(?<!YouTube )\bplays\b/.test(out.perPlay), 'a bare play count survives in the average line');
  // The three time lines say what they divide, so they carry no source word and are correct as they stand.
  assert.match(out.insight, /^Average per active day: 16 min( in the last 100 days)? · /, 'the insights average changed its shape: ' + JSON.stringify(out.insight));
  assert.match(out.avg, /^Daily average: 2 min · 40 days since /, 'the daily average changed its shape: ' + JSON.stringify(out.avg));
  assert.match(out.wend, /^Weekend vs weekday: [+-]\d+% · weekends \d+ min\/day \(\d+ days\) · weekdays \d+ min\/day \(\d+ days\)/, 'the weekend line changed its shape: ' + JSON.stringify(out.wend));
  console.log('PERPLAY ' + JSON.stringify(out.perPlay));
  console.log('OTHERS ' + JSON.stringify([out.insight, out.avg, out.wend]));
  console.log('PASS 8547: every play count names its source, and the three time lines keep their own words');
});
