// Round 9025: the summary line above Watch stats counted every key in stats.videos, while the
// "Most watched" list under it, its own "Top 5 of N" note, the spreadsheet rows and the badges all
// count only a video with a whole second of watching (rounds 3484, 3489, 7533, 8556, 9003). So a
// video opened and closed inside a second made one card say "2 hr 1 min watched · 3 YouTube plays ·
// 2 YouTube videos" over a list that named one video. One word, two counts, on one card.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = (() => { const d = new Date(at); d.setHours(0, 0, 0, 0); return dk(d); })();
  await p.clock.install({ time: new Date(at) });

  const read = async (videos, plays, total) => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      const days = {}; days[a.today] = a.total; const hours = {}; hours[20] = Math.floor(a.total);
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: a.plays, firstDay: a.today, videos: a.videos, days, hours }));
    }, { videos, plays, total, today });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(800);
    return p.evaluate(() => ({
      total: (document.getElementById('statsTotal') || {}).textContent.replace(/\s+/g, ' ').trim(),
      list: Array.from(document.querySelectorAll('#statsList li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)),
    }));
  };

  const mixed = await read({ aaaaaaaaaaa: { secs: 60, plays: 1, title: 'Alpha' }, bbbbbbbbbbb: { secs: 0.4, plays: 1, title: 'Beta' } }, 2, 60.4);
  assert.match(mixed.total, /1 YouTube video\b/, 'the summary counts the video the list names, got ' + JSON.stringify(mixed.total));
  assert.ok(!/2 YouTube videos/.test(mixed.total), 'a video with no whole second is not counted above a list that leaves it out, got ' + JSON.stringify(mixed.total));
  assert.equal(mixed.list.length, 1, 'and the list names one video, got ' + JSON.stringify(mixed.list));

  const two = await read({ aaaaaaaaaaa: { secs: 60, plays: 1, title: 'Alpha' }, bbbbbbbbbbb: { secs: 30, plays: 1, title: 'Beta' } }, 2, 90);
  assert.match(two.total, /2 YouTube videos/, 'two watched videos are still counted, got ' + JSON.stringify(two.total));
  assert.equal(two.list.length, 2, 'and both are listed, got ' + JSON.stringify(two.list));

  const flake = await read({ bbbbbbbbbbb: { secs: 0.4, plays: 1, title: 'Beta' } }, 1, 0.4);
  assert.ok(!/YouTube video/.test(flake.total), 'no video count when no video holds a whole second, got ' + JSON.stringify(flake.total));
  assert.match(flake.total, /1 YouTube play\b/, 'the play is still counted, got ' + JSON.stringify(flake.total));

  console.log('PASS 9025: the video count above Watch stats counts whole seconds, the same rule as the list under it');
});
