const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Tracking began three days ago: the days before that were never watched *or* tracked, and the
  // panel's chart and calendar say "not tracked yet" for them (round 3476).
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  const days = { '2027-05-13': 1800, '2027-05-14': 900, '2027-05-15': 600 };
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 3, firstDay: '2027-05-13', videos: { aaaaaaaaaaa: { secs: s.total, plays: 3, title: 'A' } }, days: s.days, hours: { 21: s.total } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { days, total: 3300 });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const out = await p.evaluate(async () => {
    const grab = async (id) => {
      window.__t = null;
      const orig = URL.createObjectURL;
      URL.createObjectURL = function (b) { try { const fr = new FileReader(); fr.onload = function () { window.__t = String(fr.result); }; fr.readAsText(b); } catch (e) {} return 'blob:t'; };
      const el = document.getElementById(id); if (!el) return [];
      el.click();
      await new Promise((r) => setTimeout(r, 450));
      URL.createObjectURL = orig;
      return String(window.__t || '').split('\n');
    };
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 250));
    const file = await grab('statsTxtBtn');
    const report = await grab('statsMonthReportBtn');
    return { file, report };
  });

  // Round 7581: both exports wrote "No watching" for a day from before the first tracked day, the
  // words the app uses for a day it watched and saw nothing, while the chart and the calendar say
  // "not tracked yet" about that same day.
  const fileDays = out.file.filter((l) => /^[A-Z][a-z]{2}, May \d+/.test(l));
  assert.ok(fileDays.length >= 7, 'the file lists seven days, got ' + JSON.stringify(out.file.slice(0, 6)));
  assert.ok(fileDays.some((l) => /not tracked yet/.test(l)), 'a day before tracking says so in the file, got ' + JSON.stringify(fileDays));
  assert.ok(!fileDays.some((l) => /May 12: No watching/.test(l)), 'and does not claim nothing was watched on it, got ' + JSON.stringify(fileDays));

  const byDay = out.report.indexOf('By day:');
  assert.ok(byDay > 0, 'the report has its day section, got ' + JSON.stringify(out.report.slice(0, 6)));
  const reportDays = out.report.slice(byDay + 1).filter((l) => l.trim());
  assert.ok(reportDays.length >= 15, 'the report lists every day of the month, got ' + reportDays.length);
  assert.ok(reportDays.some((l) => /not tracked yet/.test(l)), 'the report says it too, got ' + JSON.stringify(reportDays.slice(0, 6)));
  assert.ok(!reportDays.some((l) => /May 1: No watching/.test(l)), 'and does not claim nothing was watched on the 1st, got ' + JSON.stringify(reportDays.slice(0, 6)));
  assert.ok(reportDays.some((l) => /May 13: 30 min/.test(l)), 'a tracked day still shows its time, got ' + JSON.stringify(reportDays.slice(10, 16)));
});
