const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 15);
  const run = async (stats, button) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    }, stats);
    await p.setViewportSize({ width: 390, height: 900 });
    await boot();
    return p.evaluate((id) => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      window.__blobText = null;
      const OB = window.Blob;
      window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
      const el = document.getElementById(id); if (el) el.click();
      const t = document.getElementById('vpToast');
      return { toast: t ? t.textContent.replace(/\s+/g, ' ').trim() : '', text: window.__blobText };
    }, button);
  };
  // Months of history, but nothing yet this month.
  const lastMonth = await run({ total: 600, plays: 2, days: { [dk(prev)]: 600 }, videos: { aaaaaaaaaaa: { secs: 600, plays: 2, title: 'A' } }, hours: { 21: 600 } }, 'statsMonthReportBtn');
  assert.match(lastMonth.toast, /No watching this month yet/, 'the month report names the month, got "' + lastMonth.toast + '"');
  assert.doesNotMatch(lastMonth.toast, /No watch stats yet/, 'it does not say the whole device has no stats, got "' + lastMonth.toast + '"');
  assert.equal(lastMonth.text, null, 'and it writes no file for an empty month');
  // A device with nothing at all still gets the panel exports' own sentence.
  const empty = await run({ total: 0, plays: 0, videos: {}, days: {}, hours: {} }, 'statsCsvBtn');
  assert.match(empty.toast, /No watch stats yet/, 'the spreadsheet export still says there are no stats at all, got "' + empty.toast + '"');
  // A month with watching still writes the report.
  const live = await run({ total: 900, plays: 2, days: { [dk(now)]: 900 }, videos: { aaaaaaaaaaa: { secs: 900, plays: 2, title: 'A' } }, hours: { 21: 900 } }, 'statsMonthReportBtn');
  assert.ok(live.text && /^Month report - /.test(live.text), 'a month with watching still writes its report, got ' + JSON.stringify(String(live.text).slice(0, 40)));
  assert.match(live.text, /Total watched: 15 min/, 'and it carries the month total, got ' + JSON.stringify(live.text.split('\n')[1]));
  console.log('PASS the month report says nothing was watched this month, not that there are no stats');
});
