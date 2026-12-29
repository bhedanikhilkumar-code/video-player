// Round 9940: the sort line counts the same plays the sort did.
//
// With a plays sort on, the line under a list names the videos that could not be placed: "1 video has never been played -
// it sits at the end." The sort itself orders by the cleaned per-video plays, but this line parsed vp-stats.v1 itself, so a
// video whose plays all sat on a day that has not happened was counted as played: it sat at the end of the list while the
// line said nothing about it. Measured on the base: the control store says "1 video has never been played - it sits at the
// end." and the same store with that day's plays on it says nothing at all.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (withFuture) => p.evaluate((f) => {
    const lib = { favs: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }, { id: 'bbbbbbbbbbb', title: 'Beta' }], later: [], hist: [], queue: [], pls: [] };
    const days = { '2026-12-15': 600 };
    const stats = { total: 600, plays: 3, firstDay: '2026-12-15',
      videos: { aaaaaaaaaaa: { secs: 600, plays: 3, title: 'Alpha' }, bbbbbbbbbbb: { secs: f ? 7200 : 0, plays: f ? 2 : 0, title: 'Beta' } },
      days: days, hours: { 20: 600 } };
    if (f) {
      days['2026-12-20'] = 7200;
      stats.total = 7800; stats.plays = 5;
      stats.vday = { '2026-12-20': { bbbbbbbbbbb: { secs: 7200, plays: 2 } } };
      stats.hday = { '2026-12-20': { 9: 7200 } };
    }
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-favdir5655.v1', JSON.stringify({ plays: 'most' }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(stats));
  }, withFuture);
  const read = () => p.evaluate(() => {
    const el = document.getElementById('favLenSay8995');
    return el ? ((el.hidden ? 'HIDDEN:' : '') + (el.textContent || '').replace(/\s+/g, ' ').trim()) : 'missing';
  });

  await seed(false);
  await boot();
  await p.waitForTimeout(1200);
  const clean = await read();
  assert.match(clean, /1 video has never been played - it sits at the end\./, 'the control names the video that could not be placed: ' + JSON.stringify(clean));

  await seed(true);
  await boot();
  await p.waitForTimeout(1200);
  const future = await read();
  assert.equal(future, clean, 'the sort line counts the same plays the sort did: ' + JSON.stringify(future) + ' vs ' + JSON.stringify(clean));

  assert.deepEqual(errors, []);
  console.log('PASS the sort line counts the same plays the sort did');
}).catch(e => { console.error(e); process.exitCode = 1; });
