// Round 7680: the Watch insights line dropped its "Most replayed" fact for a video with no stored
// title - the line fell back to the average and the finish rate and said nothing about the video -
// while the top videos list right under it names the same video "Video <id>" (round 3435's
// fallback), as the spreadsheet (7649) and the saved text file already do. The line now names the
// video the way the list does, and uses the library title the list falls back to when the stats
// record has none.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const seed = async (videos, lib) => {
    const days = {}; days[dk(new Date())] = 600;
    await p.evaluate(([s, l]) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(l));
    }, [{ total: 600, plays: 6, videos, days, hours: {} }, lib]);
    await boot();
  };
  const read = () => p.evaluate(() => {
    const el = document.getElementById('statsInsight');
    const t = document.querySelector('#statsList .stats-li-title');
    return { insight: el ? el.textContent : null, list: t ? t.textContent : null };
  });
  await seed({ dQw4w9WgXcQ: { secs: 600, plays: 5 } }, { hist: [] });
  let r = await read();
  assert.equal(r.list, 'Video dQw4w9WgXcQ', 'the top videos list names a video with no stored title "Video <id>", got ' + JSON.stringify(r.list));
  assert.match(String(r.insight), /Most replayed: Video dQw4w9WgXcQ \(5 plays\)/,
    'the insights line names the most replayed video the way the list does, got ' + JSON.stringify(r.insight));
  await seed({ bbbbbbbbbbb: { secs: 400, plays: 6 } }, { hist: [{ id: 'bbbbbbbbbbb', title: 'Library title', done: false }] });
  r = await read();
  assert.equal(r.list, 'Library title', 'the list falls back to the title the library holds, got ' + JSON.stringify(r.list));
  assert.match(String(r.insight), /Most replayed: Library title \(6 plays\)/,
    'the insights line uses the same library title fallback, got ' + JSON.stringify(r.insight));
  console.log('PASS the insights line names an untitled most-replayed video, as the list does');
});
