// Round 9935: a day that has not happened takes its per-video time with it.
//
// 9934 dropped a future day from the total and the day map, but the per-video rows had no date on them, so the hour
// from the day that has not happened stayed in a row: measured on the base with a day four days ahead holding 1 hr of
// one video, "Average per play" read 30 min where the card counts 15 min, and Most watched showed that video at
// "1 hr 40 min" against a total of "1 hr". A second of watching is now recorded with the day it landed on, so the day
// takes its own rows' time with it. A store written before this round carries no such record; there the rows are held
// to the figure the card counts, so no row claims more watching than the total has.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (mode) => p.evaluate((m) => {
    const d = (n) => { const x = new Date(); x.setHours(0,0,0,0); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth()+1).padStart(2,'0') + '-' + String(x.getDate()).padStart(2,'0'); };
    const days = {}; days[d(-1)] = 2400; days[d(0)] = 1200;
    const videos = { a: { secs: 1200, plays: 2, title: 'A' }, b: { secs: 2400, plays: 2, title: 'B' } };
    const stats = { total: 3600, plays: 4, videos: videos, days: days, hours: {} };
    if (m !== 'clean') {
      days[d(4)] = 3600;                 // a day that has not happened, all of it on video b
      videos.b.secs = 2400 + 3600;
      stats.total = 3600 + 3600;
      if (m === 'dated') stats.vday = { [d(4)]: { b: 3600 } };
    }
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(stats));
  }, mode);
  const read = () => p.evaluate(() => {
    const g = (id) => ((document.getElementById(id) || {}).textContent || '').replace(/\s+/g, ' ').trim();
    const rows = Array.prototype.map.call(document.querySelectorAll('#statsList .stats-li-nums'), (n) => (n.textContent || '').replace(/\s+/g, ' ').trim());
    return { perPlay: g('statsPerPlay'), total: g('statsTotal'), rows: rows };
  });

  // The control: without the future day, the card counts 1 hr over four plays, so 15 min a play, and its two rows
  // read 40 min and 20 min.
  await seed('clean');
  await boot();
  await p.waitForTimeout(1000);
  const clean = await read();
  assert.match(clean.perPlay, /Average per play: 15 min/, 'the control average is 15 min: ' + JSON.stringify(clean.perPlay));
  assert.deepEqual(clean.rows.map((r) => r.split(' \u00b7 ')[0]), ['40 min', '20 min'], 'the control rows: ' + JSON.stringify(clean.rows));

  // A store that records which day a video's seconds came from: the day takes its own row's time with it, exactly.
  await seed('dated');
  await boot();
  await p.waitForTimeout(1000);
  const dated = await read();
  assert.equal(dated.perPlay, clean.perPlay, 'the day that has not happened is not in the per-play average: ' + JSON.stringify(dated.perPlay));
  assert.equal(dated.total, clean.total, 'nor in the total: ' + JSON.stringify(dated.total));
  assert.deepEqual(dated.rows, clean.rows, 'nor in the per-video rows, and the rows that remain keep their own numbers: ' + JSON.stringify(dated.rows));

  // A store written before this round has no record of the day a video's seconds came from. The rows are held to the
  // figure the card counts rather than split by a guess.
  await seed('undated');
  await boot();
  await p.waitForTimeout(1000);
  const undated = await read();
  assert.equal(undated.perPlay, clean.perPlay, 'an undated store does not average the dropped day either: ' + JSON.stringify(undated.perPlay));
  assert.equal(undated.total, clean.total, 'nor does its total: ' + JSON.stringify(undated.total));
  const totalSecs = 3600;
  const mins = undated.rows.map((r) => {
    const t = r.split(' \u00b7 ')[0];
    const h = /(\d+) hr/.exec(t), m = /(\d+) min/.exec(t);
    return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
  });
  assert.ok(mins.length === 2, 'both rows are still listed: ' + JSON.stringify(undated.rows));
  mins.forEach((v, i) => assert.ok(v * 60 <= totalSecs, 'no per-video row claims more watching than the total has: ' + JSON.stringify(undated.rows)));

  assert.deepEqual(errors, []);
  console.log('PASS a day that has not happened takes its per-video time with it');
}).catch(e => { console.error(e); process.exitCode = 1; });
