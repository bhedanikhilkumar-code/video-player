// Run: node tests/round11300-shuffle-play-and-by-rating-answer-once.browser.cjs
// Round 11300: the last three of the family. Shuffle play said half its answer on the card line ("Playing in shuffled
// order: Mix - 4 videos") and half in the toast that carries the Undo ("Queue replaced with the shuffled playlist"), so
// one press said two things in two places; the toast says both now. By rating said the same sentence on both channels.
// Music saved raises its toast only when there is a playlist to undo, so when there was not, both channels spoke - the
// card line answers only when the toast cannot.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (playlists, lib, rate) => p.evaluate(({ playlists, lib, rate }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(playlists));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    if (rate) localStorage.setItem('vp-rate.v1', JSON.stringify(rate));
  }, { playlists, lib, rate });
  const said = () => p.evaluate(() => ({
    card: ((document.getElementById('plMsg') || {}).textContent || '').trim(),
    toast: ((document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || '').trim(),
    undo: !!document.querySelector('#vpToast .vp-undo')
  }));
  const press = (label) => p.evaluate((label) => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
      .filter(x => (x.textContent || '').trim() === label || (x.getAttribute('aria-label') || '') === label)[0];
    if (!b) return 'no ' + label; b.click(); return 'clicked';
  }, label);
  const settle = async (before) => {
    for (let i = 0; i < 40; i++) {
      const now = await said();
      if (now.toast || now.card !== before.card) return now;
      await p.waitForTimeout(100);
    }
    return said();
  };
  const channels = (before, after, word) => [
    after.card.indexOf(word) >= 0 && after.card !== before.card ? 'card' : '',
    after.toast.indexOf(word) >= 0 ? 'toast' : ''
  ].filter(Boolean);
  const items = ['bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd', 'eeeeeeeeeee'].map((id, i) => ({ id, title: 'T' + i }));

  // A. Shuffle play: one press, one answer, both facts in it.
  await seed([{ name: 'Mix', items: items }], { queue: [], favs: [], later: [], hist: [] }, null);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  let before = await said();
  assert.equal(await press('Shuffle play: Mix'), 'clicked', 'the Shuffle play chip is there');
  let after = await settle(before);
  assert.deepEqual(channels(before, after, 'Playing in shuffled order'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Mix/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.match(after.toast, /Queue replaced with the shuffled playlist/, 'and says what happened to the queue, which the card line used to say: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  // B. By rating: one press, one answer.
  await seed([{ name: 'Mix', items: items }], { queue: [], favs: [], later: [], hist: [] }, { bbbbbbbbbbb: 5, ccccccccccc: 3, ddddddddddd: 1 });
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  before = await said();
  assert.equal(await press('By rating'), 'clicked', 'the By rating chip is there');
  after = await settle(before);
  assert.deepEqual(channels(before, after, 'Playlist sorted: best rated first'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Mix/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS Shuffle play and By rating each answer once, on the toast that carries the Undo');
}).catch(e => { console.error(e); process.exitCode = 1; });
