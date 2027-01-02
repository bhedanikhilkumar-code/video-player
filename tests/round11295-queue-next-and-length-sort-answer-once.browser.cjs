// Run: node tests/round11295-queue-next-and-length-sort-answer-once.browser.cjs
// Round 11295: Queue playlist next and Sort by length each answered one press on both channels - the card's status line
// and a toast carrying the Undo. The toast is the answer wherever it carries the Undo, and the length sort's toast now
// carries the whole sentence the card line had, including the note about the videos whose length is not known.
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

  // A. Queue playlist next: the queue gains the playlist's videos after the current one.
  await seed([{ name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }] }],
    { queue: [{ id: 'ddddddddddd', title: 'Four' }], favs: [], later: [], hist: [] });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  let before = await said();
  assert.equal(await press('Queue playlist next: Mix'), 'clicked', 'the Queue playlist next chip is there');
  let after = await settle(before);
  const queueLen = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.length; } catch (e) { return -1; } });
  assert.equal(queueLen, 3, 'the playlist lined up in the queue: ' + queueLen);
  assert.deepEqual(channels(before, after, 'Playlist lined up next'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Mix/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  // B. Sort by length: two known lengths, so the chip sorts and answers.
  await seed([{ name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }, { id: 'eeeeeeeeeee', title: 'Five' }] }],
    { queue: [], favs: [], later: [], hist: [{ id: 'bbbbbbbbbbb', dur: 600 }, { id: 'ccccccccccc', dur: 60 }, { id: 'eeeeeeeeeee', dur: 300 }] });
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  before = await said();
  assert.equal(await press('By length'), 'clicked', 'the By length chip is there');
  after = await settle(before);
  assert.deepEqual(channels(before, after, 'Playlist sorted'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Mix/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS Queue playlist next and Sort by length each answer once, on the toast that carries the Undo');
}).catch(e => { console.error(e); process.exitCode = 1; });
