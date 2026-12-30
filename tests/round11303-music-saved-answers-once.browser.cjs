// Run: node tests/round11303-music-saved-answers-once.browser.cjs
// Round 11303: Music saved raised its toast only when there was a Music playlist to replace, and the card line always
// spoke - so with a Music playlist one press said it on both channels, and without one the card line was the only answer.
// The card line answers only when the toast cannot now, so one press says one thing either way.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (playlists, queue) => p.evaluate(({ playlists, queue }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(playlists));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue, favs: [], later: [], hist: [] }));
  }, { playlists, queue });
  const said = () => p.evaluate(() => ({
    card: ((document.getElementById('plMsg') || {}).textContent || '').trim(),
    toast: ((document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || '').trim(),
    undo: !!document.querySelector('#vpToast .vp-undo')
  }));
  const naming = (a) => [a.card.indexOf('Music saved') >= 0 ? 'card' : '', a.toast.indexOf('Music saved') >= 0 ? 'toast' : ''].filter(Boolean);
  const pressMusic = () => p.evaluate(() => { const b = document.getElementById('saveMusicBtn'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  const answerReplace = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => (x.textContent || '').trim() === 'Replace')[0];
    if (!b) return 'no Replace'; b.click(); return 'clicked';
  });

  await seed([{ name: 'Music', items: [{ id: 'ccccccccccc', title: 'Three' }] }], [{ id: 'bbbbbbbbbbb', title: 'Two' }]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.equal(await pressMusic(), 'clicked', 'the Save Music chip is there');
  await p.waitForTimeout(500);
  assert.equal(await answerReplace(), 'clicked', 'the Replace confirm is answered');
  await p.waitForTimeout(900);
  const a = await said();
  assert.deepEqual(naming(a), ['toast'], 'with a Music playlist to replace, one press answers once, in the toast with the Undo: ' + JSON.stringify(a));
  assert.equal(a.undo, true, 'and the Undo is there: ' + JSON.stringify(a));

  await seed([], [{ id: 'bbbbbbbbbbb', title: 'Two' }]);
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  const beforeB = await said();
  assert.equal(await pressMusic(), 'clicked', 'the chip is there with no Music playlist');
  let b = await said();
  for (let i = 0; i < 30 && b.card === beforeB.card && !b.toast; i++) { await p.waitForTimeout(100); b = await said(); }
  assert.deepEqual(naming(b), ['card'], 'with nothing to undo, the card line answers alone: ' + JSON.stringify(b));

  assert.deepEqual(errors, []);
  console.log('PASS Music saved answers once whether or not there is a Music playlist to replace');
}).catch(e => { console.error(e); process.exitCode = 1; });
