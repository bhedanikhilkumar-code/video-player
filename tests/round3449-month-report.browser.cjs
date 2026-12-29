const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(); const y = now.getFullYear(), m = now.getMonth(), last = now.getDate();
  const days = {}; days[dk(new Date(y, m, 1))] = 3600; if (last > 1) days[dk(now)] = 1800;
  const prev = new Date(y, m, 0); days[dk(prev)] = 9999; // last month's day must not count
  const run = async (lang, seedDays) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 20000, plays: 3, videos: { a: { secs: 20000, plays: 3, title: 'A' } }, days: s.d, hours: { 21: 5400 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, d: seedDays });
    await boot();
    return p.evaluate(() => {
      window.__blobText = null; const OB = window.Blob;
      window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
      const b = document.getElementById('statsMonthReportBtn');
      if (!b) return { btn: null };
      b.click();
      return { btn: b.textContent, text: window.__blobText };
    });
  };
  const en = await run('en', days);
  assert.ok(en.btn === 'Month report', 'a Month report button exists, got ' + JSON.stringify(en.btn));
  const lines = en.text.split('\n');
  const monthName = new Date(y, m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  assert.equal(lines[0], 'Month report - ' + monthName, 'title line, got ' + lines[0]);
  assert.equal(lines[1], 'Total watched: ' + (last > 1 ? '1 hr 30 min' : '1 hr'), 'only this month counts, got ' + lines[1]);
  assert.equal(lines[2], 'Days with watching: ' + (last > 1 ? 2 : 1) + '/' + last, 'days with watching, got ' + lines[2]);
  assert.ok(/^Best day: .* \u00b7 1 hr$/.test(lines[3]), 'best day, got ' + lines[3]);
  const bw = lines.indexOf('By week:'), bd = lines.indexOf('By day:');
  assert.ok(bw > 3 && bd > bw + 1, 'has By week and By day sections');
  assert.equal(lines.slice(bd + 1).filter(Boolean).length, last, 'one line per elapsed day');
  assert.ok(lines.slice(bw + 1, bd).filter(Boolean).every((l) => /: (No watching|\d+ (hr|min|sec))/.test(l)), 'week lines carry a time or No watching');
  assert.ok(lines.slice(bd + 1).filter((l) => /No watching/.test(l)).length === last - (last > 1 ? 2 : 1), 'empty days say No watching');
  const hi = await run('hi', days);
  assert.ok(/महीने/.test(hi.btn) && /महीने की रिपोर्ट/.test(hi.text.split('\n')[0]) && !/Total watched|By week|By day|Days with/.test(hi.text), 'Hindi file is localized, got ' + JSON.stringify(hi.text.split('\n').slice(0, 6)));
  const gu = await run('gu', days);
  assert.ok(/મહિનાનો/.test(gu.btn) && !/Total watched|By week|By day|Days with/.test(gu.text), 'Gujarati file is localized');
  const none = await run('en', { [dk(prev)]: 9999 });
  assert.equal(none.text, null, 'no file when this month has no watching');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the month report is written for a month with watching and not written for one without: '
    + (none.text === null ? 'null when this month has none' : 'unexpectedly "' + none.text + '"'));
});
