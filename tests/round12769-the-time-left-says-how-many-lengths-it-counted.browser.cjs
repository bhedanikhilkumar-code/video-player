// Round 12769 (playlists lane): the playlist card's length line states a time left for the unwatched videos while counting
// only those whose length the app has learned. This guard reads the line off the card and refuses a time-left figure
// that does not say how many lengths it counted.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Three videos: the first watched (1 hr), the second unwatched (10 min), the third unwatched with no length the app
  // has learned. The left figure then covers two videos having counted one.
  const id = (c) => c.repeat(11);
  const items = [{ id: id('a'), title: 'A' }, { id: id('b'), title: 'B' }, { id: id('c'), title: 'C' }];
  await p.evaluate((s) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [
      { id: s.items[0].id, title: 'A', dur: 3600, done: true },
      { id: s.items[1].id, title: 'B', dur: 600 }], favs: [], queue: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ id: 'pl1', name: 'Course', items: s.items }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { items });
  await p.setViewportSize({ width: 390, height: 1400 });
  await boot();
  const out = await p.evaluate(() => Array.from(document.querySelectorAll('.pl-len')).map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  assert.equal(out.length, 1, 'the playlist shows its length line, got ' + JSON.stringify(out));
  const line = out[0];
  console.log('playlist length line: ' + JSON.stringify(line));
  const after = line.slice(line.indexOf('unwatched'));
  assert.ok(after.indexOf('unwatched') === 0, 'the line still counts the unwatched videos, got ' + JSON.stringify(line));
  assert.ok(/2 unwatched/.test(line), 'both unwatched videos are counted, got ' + JSON.stringify(line));
  if (/left/.test(after)) {
    assert.ok(/lengths known/.test(after),
      'the time left counts only the unwatched videos whose length the app knows and says nothing about the ones it left out, so it promises a shorter rest than the playlist holds: ' + JSON.stringify(line));
  }
});
