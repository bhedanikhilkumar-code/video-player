const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Tracking began on May 13; only the 13th, 14th and 15th were ever tracked, and each had watching.
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const days = { '2027-05-13': 1800, '2027-05-14': 900, '2027-05-15': 600 };
  const seed = (firstDay) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 3, firstDay: s.firstDay, videos: { aaaaaaaaaaa: { secs: s.total, plays: 3, title: 'A' } }, days: s.days, hours: { 21: s.total } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { days, total: 3300, firstDay });
  const report = async () => {
    await boot();
    return p.evaluate(async () => {
      window.__t = null;
      const orig = URL.createObjectURL;
      URL.createObjectURL = function (b) { try { const fr = new FileReader(); fr.onload = function () { window.__t = String(fr.result); }; fr.readAsText(b); } catch (e) {} return 'blob:t'; };
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 250));
      document.getElementById('statsMonthReportBtn').click();
      await new Promise((r) => setTimeout(r, 450));
      URL.createObjectURL = orig;
      return String(window.__t || '').split('\n');
    });
  };

  await seed('2027-05-13');
  const out = await report();

  // Round 7586: the report counted every day of the month so far in the "of" figure, including the
  // twelve days before tracking began, while its own day list says "not tracked yet" about those
  // same days and the saved text file names May 13 as where the month starts.
  const daysLine = out.find((l) => /^Days with watching:/.test(l));
  console.log('tracked since May 13: days line "' + daysLine + '"');
  assert.ok(daysLine, 'the report counts days with watching, got ' + JSON.stringify(out.slice(0, 4)));
  assert.ok(!/3\/15/.test(daysLine), 'the "of" figure is not every day of the month, got ' + JSON.stringify(daysLine));
  assert.ok(/3\/3\b/.test(daysLine), 'three tracked days, all three with watching, got ' + JSON.stringify(daysLine));
  assert.ok(/\(from May 13\)/.test(daysLine), 'and it names where the count starts, got ' + JSON.stringify(daysLine));

  const weeks = out.slice(out.indexOf('By week:') + 1).filter((l) => /^May \d/.test(l));
  console.log('tracked since May 13: week rows ' + JSON.stringify(weeks));
  assert.ok(weeks.length >= 3, 'the report has its week rows, got ' + JSON.stringify(weeks));
  assert.ok(weeks.some((l) => /^May 1 - May 2: not tracked yet$/.test(l)), 'a week before tracking says so, got ' + JSON.stringify(weeks));
  assert.ok(weeks.some((l) => /^May 3 - May 9: not tracked yet$/.test(l)), 'the same for the next one, got ' + JSON.stringify(weeks));
  assert.ok(!weeks.some((l) => /^May 1 - May 2: No watching$/.test(l)), 'and does not claim nothing was watched on it, got ' + JSON.stringify(weeks));
  // Round 7621 narrowed the week's own range to the tracked days, so the watched week now starts
  // on the 13th; its time is what this test pins.
  assert.ok(weeks.some((l) => /^May 13 - May 15: 55 min$/.test(l)), 'the week with watching keeps its time, got ' + JSON.stringify(weeks));

  // A device that has been tracking since January has no untracked days this month, so the "of"
  // figure stays every day so far and no start is named.
  await seed('2027-01-04');
  const longOut = await report();
  const longLine = longOut.find((l) => /^Days with watching:/.test(l));
  console.log('tracked since January: days line "' + longLine + '"');
  assert.ok(/^Days with watching: 3\/15$/.test(String(longLine)), 'a month fully inside tracking counts every day so far, got ' + JSON.stringify(longLine));
});
