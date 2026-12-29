// Run: node tests/round11252-two-more-chips-answer-once.browser.cjs
// Round 11252: Shuffle order and Update each answered one press on both channels - the card's status line and a toast
// carrying the Undo. The toast is the answer wherever it carries an Undo, so the card line goes. One guard, two presses,
// and every "did the card line answer?" is a before-and-after because the card's status line is never empty at rest.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (playlists, lib) => p.evaluate(({ playlists, lib }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(playlists));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { playlists, lib });
  const said = () => p.evaluate(() => ({
    card: ((document.getElementById('plMsg') || {}).textContent || '').trim(),
    toast: ((document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || '').trim(),
    undo: !!document.querySelector('#vpToast .vp-undo')
  }));
  const store = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(p => p.name + ':' + (p.items || []).map(x => x.id).join('+')); } catch (e) { return ['unreadable']; } });
  const press = (label) => p.evaluate((label) => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
      .filter(x => (x.textContent || '').trim() === label || (x.getAttribute('aria-label') || '') === label)[0];
    if (!b) return 'no ' + label; b.click(); return 'clicked';
  }, label);
  const settle = async (before) => {
    for (let i = 0; i < 30; i++) {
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

  await seed([{ name: 'Mix', items: ['bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd', 'eeeeeeeeeee', 'fffffffffff', 'ggggggggggg']
    .map((id, i) => ({ id, title: 'T' + i })) }], { queue: [], favs: [], later: [], hist: [] });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  let before = await said();
  assert.equal(await press('Shuffle order'), 'clicked', 'the Shuffle order chip is there to press');
  let after = await settle(before);
  const shuffled = (await store())[0];
  assert.notEqual(shuffled, 'Mix:bbbbbbbbbbb+ccccccccccc+ddddddddddd+eeeeeeeeeee+fffffffffff+ggggggggggg', 'the order really changed: ' + shuffled);
  assert.deepEqual(channels(before, after, 'Playlist order shuffled'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Mix/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  await seed([{ name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] }],
    { queue: [{ id: 'ccccccccccc', title: 'Three' }, { id: 'ddddddddddd', title: 'Four' }], favs: [], later: [], hist: [] });
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  before = await said();
  assert.equal(await press('Update'), 'clicked', 'the Update chip is there to press');
  await p.waitForTimeout(500);
  const confirmed = await p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => (x.textContent || '').trim() === 'Replace')[0];
    if (!b) return 'no Replace'; b.click(); return 'clicked';
  });
  assert.equal(confirmed, 'clicked', 'the confirm is there to answer');
  after = await settle(before);
  assert.deepEqual(await store(), ['Mix:ccccccccccc+ddddddddddd'], 'the queue replaced the videos: ' + JSON.stringify(await store()));
  assert.deepEqual(channels(before, after, 'Updated'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Mix/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS Shuffle order and Update each answer once, on the toast that carries the Undo');
}).catch(e => { console.error(e); process.exitCode = 1; });
