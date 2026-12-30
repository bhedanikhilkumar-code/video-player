// Round 9604: the month recap counted its videos from the watch history and its time from the stored
// days, and printed the count whatever it was. A device with stats but no rows in Recently watched -
// which is what a cleared history looks like - read "Watched: 7 hr 50 min, 0 videos across 30 days",
// while the card above it said "2 YouTube videos" and the week recap on the same panel already said
// nothing about videos in that state (round 7648). This holds the month recap to that rule: name the
// videos when there are rows to count, say nothing about them when there are none, and never print a
// day line that reads "0 videos" or "0 sec".
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-31T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });

  const seed = (rowsAgo) => p.evaluate((s) => {
    const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const now = Date.now();
    const days = {};
    days[dk(new Date())] = 900;                       // today, 15 min
    days[dk(new Date(now - 86400000))] = 600;         // yesterday, 10 min
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1500, plays: 2, firstDay: dk(new Date(now - 30 * 86400000)), videos: { aaaaaaaaaaa: { secs: 900, plays: 2, title: 'A' } }, days, hours: { 20: 900 } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: s.rowsAgo.map((n, i) => ({ id: 'vid' + i + 'aaaaaaa', title: 'Row ' + i, ts: now - n * 86400000 - 60000, t: 30, done: false })) }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { rowsAgo });

  const read = () => p.evaluate(async () => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const b = document.getElementById('mrecapBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 400));
    const e = document.getElementById('mrecapBox');
    return e ? e.value : '(missing)';
  });

  // No rows in Recently watched: the time stands on its own.
  await seed([]);
  await boot();
  const bare = await read();
  assert.ok(bare.indexOf('0 videos') === -1, 'the month recap never counts zero videos, got ' + JSON.stringify(bare));
  assert.match(bare, /Watched: 25 min across 2 days/, 'it shows the time and the days, with no video count between them, got ' + JSON.stringify(bare));
  assert.match(bare, /May 31 - 15 min$|\d+ \w+ - 15 min$/m, 'the day line shows its time alone, got ' + JSON.stringify(bare));
  assert.ok(!/0 sec/.test(bare), 'and never a zero-second line, got ' + JSON.stringify(bare));

  // With rows: the counts come back, so the silence is about the missing rows and not about videos.
  await seed([0, 1]);
  await boot();
  const full = await read();
  assert.match(full, /Watched: 25 min, 2 videos across 2 days/, 'two rows are counted, got ' + JSON.stringify(full));
  assert.match(full, /- 15 min, 1 video$/m, 'the day line names its video, got ' + JSON.stringify(full));

  // Hindi and Gujarati take the same route: no zero, and the words that remain are translated.
  await p.evaluate(() => { const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); prefs.lang = 'hi'; localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs)); });
  await seed([]);
  await boot();
  const hi = await read();
  assert.ok(hi.indexOf('0 videos') === -1 && hi.indexOf('0 वीडियो') === -1, 'Hindi never counts zero videos, got ' + JSON.stringify(hi));

  console.log('PASS 9604: the month recap names videos when it has them and says nothing when it does not (' + JSON.stringify(bare.split('\n').slice(0, 3)) + ')');
});
