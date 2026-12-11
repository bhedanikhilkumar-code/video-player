const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const today = dk(now), yest = dk(new Date(now.getTime() - 86400000)), day2 = dk(new Date(now.getTime() - 2 * 86400000));
  // Watched time is stored with a fraction: a seek, a rate change or a pause lands mid-second.
  const days = { [today]: 29.6, [yest]: 61.5, [day2]: 0.4 };
  const total = 91.5;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s.stats));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { stats: { total, plays: 3, firstDay: day2, videos: { aaaaaaaaaaa: { secs: total, plays: 3, title: 'Fractional' } }, days, hours: { 9: 29.6, 21: 61.5 } } });
  await p.setViewportSize({ width: 360, height: 900 });
  await boot();
  const out = await p.evaluate(() => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    window.__blobText = null;
    const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsCsvBtn').click();
    const todayLine = document.getElementById('statsToday');
    return { csv: window.__blobText, today: todayLine ? todayLine.textContent.replace(/\s+/g, ' ').trim() : '' };
  });
  assert.ok(out.csv && out.csv.length > 40, 'the spreadsheet file was built');
  const rows = out.csv.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean).map((r) => r.split(','));
  const dayRow = (k) => rows.find((r) => r[0] === 'day' && r[1] === k);
  const num = (v) => Number(v);
  // The card drops the fraction: 29.6 sec of today reads as 29 sec there.
  assert.match(out.today, /29 sec/, 'the card shows today as 29 sec, got "' + out.today + '"');
  assert.equal(num(dayRow(today)[3]), 29, 'the spreadsheet writes today as the same 29 the card shows, got ' + dayRow(today)[3]);
  assert.equal(num(dayRow(yest)[3]), 61, 'yesterday of 61.5 sec is written as 61, got ' + dayRow(yest)[3]);
  const hourRows = rows.filter((r) => r[0] === 'hour');
  assert.deepEqual(hourRows.map((r) => [r[1], r[3]]), [['09:00', '29'], ['21:00', '61']], 'hour rows drop the fraction too, got ' + JSON.stringify(hourRows));
  const videoRow = rows.find((r) => r[0] === 'video');
  assert.equal(num(videoRow[3]), 91, 'the video row writes 91 for 91.5 sec, got ' + videoRow[3]);
  // The reason it matters: rounding each day up made the day rows add up to more time than the
  // app says was watched. Floored rows can never sum past the total.
  const daySum = rows.filter((r) => r[0] === 'day').reduce((a, r) => a + num(r[3]), 0);
  assert.ok(daySum <= Math.floor(total), 'the day rows add up to ' + daySum + ' sec, which must not exceed the ' + Math.floor(total) + ' sec the app reports');
  console.log('PASS the spreadsheet seconds match the card, and the day rows never sum past the total');
});
