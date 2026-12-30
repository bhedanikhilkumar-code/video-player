const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Round 7575: the month report splits the month into calendar weeks by hand - the first week cut
  // at the month's first day, the last at today - so the edges are where a wrong number hides. Two
  // clocks pin them: August 2027 starts on a Sunday and ends on a Tuesday, and February 2028 holds
  // the leap day. Both runs assert the exact week lines, the total they add up to, and the day count.
  const run = async (clock, days, total, expect) => {
    await p.clock.install({ time: new Date(clock) });
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: Object.keys(s.days).length, firstDay: Object.keys(s.days).sort()[0], videos: { aaaaaaaaaaa: { secs: s.total, plays: Object.keys(s.days).length, title: 'A' } }, days: s.days, hours: { 21: s.total } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { days, total });
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    const lines = await p.evaluate(async () => {
      window.__mr = null;
      const orig = URL.createObjectURL;
      URL.createObjectURL = function (b) { try { const fr = new FileReader(); fr.onload = function () { window.__mr = String(fr.result); }; fr.readAsText(b); } catch (e) {} return 'blob:t'; };
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 250));
      const mr = document.getElementById('statsMonthReportBtn'); if (mr) mr.click();
      await new Promise((r) => setTimeout(r, 400));
      URL.createObjectURL = orig;
      return String(window.__mr || '').split('\n');
    });
    const head = lines.slice(0, 4);
    const weekStart = lines.indexOf('By week:');
    const dayStart = lines.indexOf('By day:');
    assert.ok(weekStart > 0 && dayStart > weekStart, 'the report has its week and day sections, got ' + JSON.stringify(lines.slice(0, 8)));
    const weeks = lines.slice(weekStart + 1, dayStart).filter((l) => l.trim());
    assert.deepEqual(weeks, expect.weeks, 'the week lines cover the month edge to edge, got ' + JSON.stringify(weeks));
    assert.match(head[0], new RegExp('^Month report - ' + expect.month), 'the report names the month, got ' + JSON.stringify(head[0]));
    assert.equal(head[1], 'Total watched: ' + expect.total, 'the total, got ' + JSON.stringify(head[1]));
    assert.equal(head[2], 'Days with watching: ' + expect.daysWith, 'the day count covers the whole month, got ' + JSON.stringify(head[2]));
    const dayLines = lines.slice(dayStart + 1).filter((l) => l.trim());
    console.log(expect.month + ' report: head ' + JSON.stringify(head.slice(0, 3)) + ' | weeks ' + JSON.stringify(weeks) + ' | day lines ' + dayLines.length);
    assert.equal(dayLines.length, expect.daysInMonth, 'one line per day of the month, got ' + dayLines.length);
  };

  await run('2027-08-31T12:00:00', { '2027-08-01': 3600, '2027-08-03': 1800, '2027-08-09': 900, '2027-08-30': 600, '2027-08-31': 300 }, 7200, {
    month: 'August 2027',
    total: '2 hr',
    daysWith: '5/31',
    daysInMonth: 31,
    weeks: ['Aug 1: 1 hr', 'Aug 2 - Aug 8: 30 min', 'Aug 9 - Aug 15: 15 min', 'Aug 16 - Aug 22: No watching', 'Aug 23 - Aug 29: No watching', 'Aug 30 - Aug 31: 15 min'],
  });

  await run('2028-02-29T12:00:00', { '2028-02-01': 600, '2028-02-29': 1200 }, 1800, {
    month: 'February 2028',
    total: '30 min',
    daysWith: '2/29',
    daysInMonth: 29,
    weeks: ['Feb 1 - Feb 6: 10 min', 'Feb 7 - Feb 13: No watching', 'Feb 14 - Feb 20: No watching', 'Feb 21 - Feb 27: No watching', 'Feb 28 - Feb 29: 20 min'],
  });
});
