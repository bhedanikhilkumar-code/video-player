const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const ids = ['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc','ddddddddddd','eeeeeeeeeee','fffffffffff','ggggggggggg','hhhhhhhhhhh','iiiiiiiiiii','jjjjjjjjjjj'];
  const hist = ids.map((id, i) => ({ id, title: 'V' + i, done: i < 5, t: 30, dur: 600 }));
  const seed = async (prefs) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: s.hist, favs: [], queue: [], later: [] }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }, s.prefs)));
    }, { hist, prefs });
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    return p.evaluate(() => ({ fin: ((document.getElementById('histFinLine') || {}).textContent || '').trim(), rows: document.querySelectorAll('#histList .lib-item').length }));
  };

  // Round 7570: the line counted the filtered view, so with "only unwatched" on it read
  // "0 / 5 finished" - a figure that can only be zero there - beside a history where five of ten
  // were finished, and the other filters changed the denominator without a word. It counts the
  // history itself now.
  const plain = await seed({});
  assert.equal(plain.fin, '5 / 10 finished', 'unfiltered, the line counts the history, got ' + JSON.stringify(plain));
  assert.equal(plain.rows, 10, 'sanity: the list shows all ten rows, got ' + JSON.stringify(plain));

  const unwatched = await seed({ histUnwatched: true });
  assert.equal(unwatched.rows, 5, 'sanity: the filter shows five rows, got ' + JSON.stringify(unwatched));
  assert.equal(unwatched.fin, '5 / 10 finished', 'the count still describes the history under a filter, got ' + JSON.stringify(unwatched));

  const shorts = await seed({ histHideShorts: true });
  assert.equal(shorts.fin, '5 / 10 finished', 'and under the shorts filter too, got ' + JSON.stringify(shorts));
});
