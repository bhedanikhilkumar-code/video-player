const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = async (speed) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'aaaaaaaaaaa', title: 'A', dur: 1200 }, { id: 'bbbbbbbbbbb', title: 'B', dur: 600 }], favs: [], queue: [], later: [{ id: 'aaaaaaaaaaa', title: 'A', ts: Date.now() - 86400000 }, { id: 'bbbbbbbbbbb', title: 'B', ts: Date.now() - 3600000 }] }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, speed: s.speed }));
    }, { speed });
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    return p.evaluate(() => ((document.getElementById('laterTime') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  };

  // Round 7564: the Watch later total was the videos' own length while the "done by" clock at the end
  // of the same line counts the time at the current speed, so at 2x the line said "~ 30 min" and a
  // finish time a quarter of an hour away. Both figures on the line are wall time now.
  const normal = await seed(1);
  console.log('watch later at 1x: "' + normal + '"');
  assert.match(normal, /Total length: ~ 30 min/, 'at normal speed the backlog is its own 30 min, got ' + JSON.stringify(normal));
  assert.doesNotMatch(normal, /at current speed/, 'and it says nothing about speed, got ' + JSON.stringify(normal));
  assert.match(normal, /done by /, 'the clock is there, got ' + JSON.stringify(normal));

  const fast = await seed(2);
  console.log('watch later at 2x: "' + fast + '"');
  assert.match(fast, /Total length: ~ 15 min/, 'at 2x the same backlog takes 15 minutes of time, got ' + JSON.stringify(fast));
  assert.match(fast, /at current speed/, 'and the line says which speed it counted, got ' + JSON.stringify(fast));
  assert.match(fast, /done by /, 'the clock is still there, got ' + JSON.stringify(fast));
});
