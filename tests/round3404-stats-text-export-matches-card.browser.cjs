const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 40; i++) { const d = new Date(Date.now() - i * 86400000); const s = i % 3 === 0 ? 5400 : (i % 3 === 1 ? 1200 : 300); days[dk(d)] = s; total += s; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 40, videos: { dQw4w9WgXcQ: { secs: total - 600, plays: 39, title: 'Test video' }, abc12345678: { secs: 600, plays: 1, title: 'Short one' } }, days, hours: { 9: 3000, 21: 9000, 14: 2000 } });
  await boot();
  const cardLines = await p.evaluate(() => {
    window.__blobText = null;
    const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    const ids = ['statsWeek', 'statsMonth', 'statsMonthCmp', 'statsYest', 'statsPerPlay', 'statsBest', 'statsAvg', 'statsWend', 'statsSince'];
    const o = {};
    ids.forEach((i) => { const e = document.getElementById(i); o[i] = e && !e.hidden ? e.textContent : ''; });
    document.getElementById('statsTxtBtn').click();
    return o;
  });
  const text = await p.evaluate(() => window.__blobText);
  assert.ok(text && text.length > 40, 'the text file was built');
  const shown = Object.keys(cardLines).filter((k) => cardLines[k]);
  assert.ok(shown.length >= 6, 'the card shows several summary lines, got ' + shown.length);
  // Round 9029: the card separates a figure from its unit with U+00A0 so the two do not split across
  // lines, while the copy and the saved file fold every run of whitespace into one space. Comparing
  // the card's raw text asked the export to carry the nbsp, so a line that was there read as missing.
  const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
  const missing = shown.filter((k) => text.indexOf(flat(cardLines[k])) === -1);
  assert.deepEqual(missing.map((k) => k + ': ' + cardLines[k]), [], 'every summary line on the card is in the saved text file');
  console.log('PASS the saved text file carries the same summary lines as the card (' + shown.length + ' lines)');
});
