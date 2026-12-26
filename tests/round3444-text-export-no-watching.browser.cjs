const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date(Date.now() - 2 * 86400000))] = 3600;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  // Round 7581: the fixture tracks from seven days back, so every day the file lists is a day the
  // app was counting - the empty ones are empty, not before tracking began.
  }, { total: 3600, plays: 2, firstDay: dk(new Date(Date.now() - 7 * 86400000)), videos: { a: { secs: 3600, plays: 2, title: 'Test video' } }, days, hours: { 21: 3600 } });
  await boot();
  const text = await p.evaluate(() => {
    window.__blobText = null;
    const OB = window.Blob;
    window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
    document.getElementById('statsTxtBtn').click();
    return window.__blobText;
  });
  const lines = text.split('\n');
  assert.ok(lines.includes('Today: No watching'), 'a zero day reads "Today: No watching" like the card, got ' + JSON.stringify(lines.filter((l) => /^Today/.test(l))));
  const i = lines.indexOf('Last 7 days:');
  const week = lines.slice(i + 1, i + 8);
  const emptyDays = week.filter((l) => /No watching$/.test(l)).length;
  assert.equal(emptyDays, 6, 'six empty days say No watching, got ' + JSON.stringify(week));
  assert.ok(!/0 sec/.test(week.join('|')) && !lines.some((l) => /^Today: 0 sec/.test(l)), 'no "0 sec" lines, got ' + JSON.stringify(week));
  const watchedLine = week.find((l) => /1 hr$/.test(l)) || '';
  assert.ok(watchedLine, 'the watched day keeps its time, got ' + JSON.stringify(week));
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the saved week file says "No watching" on ' + emptyDays
    + ' of 7 days and keeps the watched day at "' + watchedLine.trim() + '", with no "0 sec" line');
});
