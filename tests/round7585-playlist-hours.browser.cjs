const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // A playlist of two one-hour videos, the first one watched: the length line and the time-left
  // part both land on whole hours. Round 7331 dropped the empty "0 min" from the queue, Watch
  // later and favourites lines; the playlist line kept printing it.
  const id = (c) => c.repeat(11);
  const items = [{ id: id('a'), title: 'A' }, { id: id('b'), title: 'B' }];
  await p.evaluate((s) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: s.items[0].id, title: 'A', dur: 3600, done: true }, { id: s.items[1].id, title: 'B', dur: 3600 }], favs: [], queue: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ id: 'pl1', name: 'Course', items: s.items }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { items });
  await p.setViewportSize({ width: 390, height: 1400 });
  await boot();
  const out = await p.evaluate(() => Array.from(document.querySelectorAll('.pl-len')).map((e) => e.textContent.replace(/\s+/g, ' ').trim()));

  assert.equal(out.length, 1, 'the playlist shows its length line, got ' + JSON.stringify(out));
  const line = out[0];
  console.log('playlist length line: ' + JSON.stringify(out) + ' -> "' + line + '"');
  assert.ok(!/\b0 min\b/.test(line), 'no empty minutes part on the playlist line, got ' + JSON.stringify(line));
  assert.ok(/^~ 2 hr\b/.test(line), 'two whole hours read as "~ 2 hr", got ' + JSON.stringify(line));
  assert.ok(/~ 1 hr left/.test(line), 'the time left reads "~ 1 hr left", got ' + JSON.stringify(line));
  assert.ok(/1 unwatched/.test(line), 'the unwatched count is still there, got ' + JSON.stringify(line));
});
