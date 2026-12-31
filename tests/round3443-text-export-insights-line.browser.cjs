const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 5400;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 5400, plays: 9, videos: { a: { secs: 5400, plays: 9, title: 'Test video' } }, days, hours: { 21: 5400 } });
  await boot();
  const card = await p.evaluate(() => document.getElementById('statsInsight').textContent);
  assert.ok(card && card.length > 10, 'the card shows an insights line, got "' + card + '"');
  const text = await p.evaluate(() => {
    window.__blobText = null;
    const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    return window.__blobText;
  });
  assert.ok(text && text.indexOf(card) !== -1, 'the saved file carries the insights line the card shows ("' + card + '")');
  // A test that exits 0 and prints nothing cannot be told apart from a stub that did nothing, so it says what it measured.
  console.log('PASS the saved stats file carries the insights line the card shows: "' + card.trim() + '" - the file is '
    + text.split('\n').length + ' lines and the line is at character ' + text.indexOf(card));
});
