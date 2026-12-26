const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 5400;
  await p.evaluate((d) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 5400, plays: 3, videos: { aaaaaaaaaaa: { secs: 3600, plays: 2, title: 'A' }, bbbbbbbbbbb: { secs: 1800, plays: 1, title: 'B' } }, days: d, hours: { 21: 5400 } }));
    localStorage.setItem('vp-chanmap.v1', JSON.stringify({ aaaaaaaaaaa: 'Alpha', bbbbbbbbbbb: 'Beta' }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, days);
  await boot();
  const card = await p.evaluate(() => document.getElementById('statsTopChan').textContent);
  assert.equal(card, 'Top channels: Alpha 1 hr \u00b7 Beta 30 min', 'the card shows the line, got "' + card + '"');
  const text = await p.evaluate(() => {
    window.__blobText = null; const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    return window.__blobText;
  });
  assert.ok(text && text.split('\n').includes(card), 'the saved file carries the Top channels line the card shows');
});
