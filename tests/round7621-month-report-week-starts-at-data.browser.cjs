const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Tracking began on May 13, in the middle of the May 10-16 week.
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const days = { '2027-05-13': 1800, '2027-05-14': 900, '2027-05-15': 600 };
  const seed = (firstDay, d) => p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3300, plays: 3, firstDay: s.firstDay, videos: { aaaaaaaaaaa: { secs: 3300, plays: 3, title: 'A' } }, days: s.days, hours: { 21: 3300 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { firstDay, days: d });
  const weeks = async () => {
    await boot();
    return p.evaluate(async () => {
      window.__t = null;
      const orig = URL.createObjectURL;
      URL.createObjectURL = function (bl) { try { const fr = new FileReader(); fr.onload = function () { window.__t = String(fr.result); }; fr.readAsText(bl); } catch (e) {} return 'blob:t'; };
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 300));
      document.getElementById('statsMonthReportBtn').click();
      await new Promise((r) => setTimeout(r, 450));
      URL.createObjectURL = orig;
      return String(window.__t || '').split('\n').filter((l) => /^May \d/.test(l));
    });
  };

  await seed('2027-05-13', days);
  const out = await weeks();
  console.log('tracked since May 13: week rows ' + JSON.stringify(out));
  // Round 7621: the week named May 10-15 while the 13th, 14th and 15th were the only days ever
  // tracked - three days in the label that the sum could not cover, with the day rows below it
  // saying "not tracked yet" about those same days.
  assert.ok(!out.some((l) => /^May 10 - May 15/.test(l)), 'the week does not name days before tracking, got ' + JSON.stringify(out));
  assert.ok(out.some((l) => /^May 13 - May 15: 55 min$/.test(l)), 'it starts where the data starts, got ' + JSON.stringify(out));
  assert.ok(out.some((l) => /^May 1 - May 2: not tracked yet$/.test(l)), 'a week before tracking still says so, got ' + JSON.stringify(out));

  // A device tracking since before the month keeps the week's own range.
  await seed('2027-04-28', days);
  const full = await weeks();
  console.log('tracked since April 28: week rows ' + JSON.stringify(full));
  assert.ok(full.some((l) => /^May 10 - May 15: 55 min$/.test(l)), 'a fully tracked week keeps its whole range, got ' + JSON.stringify(full));
});
