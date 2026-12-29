const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 6; i++) { const d = new Date(Date.now() - i * 86400000); const s = 2400 + i * 300; days[dk(d)] = s; total += s; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 9, videos: { dQw4w9WgXcQ: { secs: total, plays: 9, title: 'Test video' } }, days, hours: { 9: 3000, 14: 0, 21: 9000 } });
  await boot();
  const text = await p.evaluate(() => {
    window.__blobText = null;
    const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsCsvBtn').click();
    return window.__blobText;
  });
  assert.ok(text && text.length > 40, 'the spreadsheet file was built');
  const rows = text.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean).map((r) => r.split(','));
  const hourRows = rows.filter((r) => r[0] === 'hour');
  assert.equal(hourRows.length, 2, 'one row per hour with watching, got ' + JSON.stringify(hourRows));
  assert.deepEqual(hourRows.map((r) => [r[1], r[3]]), [['09:00', '3000'], ['21:00', '9000']], 'the hour rows carry the hour and its seconds, in clock order');
  assert.ok(!hourRows.some((r) => r[3] === '0'), 'an hour with nothing watched gets no row');
  assert.ok(rows.some((r) => r[0] === 'day') && rows.some((r) => r[0] === 'video'), 'the day and video rows are still there');
  console.log('PASS the spreadsheet carries a row per hour with watching');
});
