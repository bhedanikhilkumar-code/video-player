const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const seed = async (st) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    }, st);
    await boot();
    return p.evaluate(() => (document.getElementById('statsTotal') || {}).textContent || '');
  };

  // A stats file that kept its plays and its total but lost the per-video records.
  const gone = await seed({ total: 3600, plays: 3, videos: {}, days: { [dk(new Date())]: 3600 }, hours: { 20: 3600 } });
  assert.ok(!/0 videos/.test(gone), 'the total line does not claim zero videos when plays were counted, got "' + gone + '"');
  // Round 9026: round 8825 gave the play count its source word, so the pin that still expected the bare
  // "3 plays" went red on a line that was right. The count and the video count both name YouTube now.
  assert.match(gone, /^1 hr watched · 3 YouTube plays$/, 'the total line reports the watching it still knows about, got "' + gone + '"');

  // The normal case keeps the count.
  const normal = await seed({ total: 3600, plays: 3, videos: { a: { secs: 3600, plays: 3, title: 'Vid' } }, days: { [dk(new Date())]: 3600 }, hours: { 20: 3600 } });
  assert.match(normal, /^1 hr watched · 3 YouTube plays · 1 YouTube video$/, 'the total line still counts the videos it has, got "' + normal + '"');

  console.log('PASS the total line never says zero videos while it counts plays');
});
