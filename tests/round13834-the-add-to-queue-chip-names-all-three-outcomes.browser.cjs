// Round 13810 (playlists lane, UI): the "Add to queue" chip on the Favourites card adds what fits and stops at the queue's
// cap. It answers three different outcomes with one sentence - four added, two already queued, two that did not fit - and
// a person reading "Added to the queue: 4" has to work out the rest for themselves.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const queue = [];
    for (let i = 1; i <= 46; i++) queue.push({ id: 'q' + String(i).padStart(10, '0'), title: 'Queued ' + i, ts: Date.now(), t: 0, dur: 60 });
    const favs = [
      { id: 'q0000000001', title: 'Queued 1', ts: Date.now(), t: 0, dur: 60 },
      { id: 'q0000000002', title: 'Queued 2', ts: Date.now(), t: 0, dur: 60 },
      { id: 'fnewone0001', title: 'New One', ts: Date.now(), t: 0, dur: 60 },
      { id: 'fnewtwo0001', title: 'New Two', ts: Date.now(), t: 0, dur: 60 },
      { id: 'fnewthree01', title: 'New Three', ts: Date.now(), t: 0, dur: 60 },
      { id: 'fnewfour001', title: 'New Four', ts: Date.now(), t: 0, dur: 60 },
      { id: 'fnewfive001', title: 'New Five', ts: Date.now(), t: 0, dur: 60 },
      { id: 'fnewsix0001', title: 'New Six', ts: Date.now(), t: 0, dur: 60 }
    ];
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-rate.v1', JSON.stringify({}));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue, favs: favs, later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const chip = await p.evaluate(() => {
    const row = document.querySelector('.lib-listtools[data-for="lhFavs"]');
    if (!row) return 'no row';
    const buttons = row.querySelectorAll('button');
    if (buttons.length < 2) return 'no add chip';
    buttons[1].click();
    return 'clicked';
  });
  assert.equal(chip, 'clicked', 'the Favourites card offers the add chip: ' + chip);
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => {
    const el = document.getElementById('libListMsg');
    return {
      line: el ? (el.textContent || '').trim() : '',
      queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length
    };
  });
  console.log('READING after: ' + JSON.stringify(after));
  assert.equal(after.queue, 50, 'the queue fills to its cap: ' + JSON.stringify(after));
  assert.match(after.line, /Added to the queue: 4\b/, 'it says how many went in: ' + JSON.stringify(after.line));
  assert.match(after.line, /- 2 were already in the queue, skipped/, 'and how many were already there, in the queue own words: ' + JSON.stringify(after.line));
  assert.match(after.line, /- 2 left out - the queue holds 50 videos\./, 'and how many the cap kept out, in the queue\'s own words: ' + JSON.stringify(after.line));
});
