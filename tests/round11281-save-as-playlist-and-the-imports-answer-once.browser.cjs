// Run: node tests/round11281-save-as-playlist-and-the-imports-answer-once.browser.cjs
// Round 11281: Save as playlist answered on the card line and in the toast that carries its Undo, so the toast is the
// answer. The two playlist imports said "Imported playlist ... with N videos" on the card line and then a bare "Playlist
// saved" in a toast: the card line carries more, offers no Undo, and the import is started from the card, so it is the
// answer and the toast was the extra. Every "did the card line answer?" here is a before-and-after.
const assert = require('node:assert/strict');
const fs = require('node:fs');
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

  // A. Save as playlist, from Favourites: the toast carries the Undo, so it is the answer.
  await seed([], { queue: [], favs: [{ id: 'bbbbbbbbbbb', title: 'Two' }], later: [], hist: [] });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  let before = await said();
  const pressed = await p.evaluate(() => { const b = document.getElementById('favPlBtn'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  assert.equal(pressed, 'clicked', 'the Save as playlist chip is there');
  let after = await settle(before);
  assert.deepEqual(await store(), ['Favourites:bbbbbbbbbbb'], 'the list became a playlist: ' + JSON.stringify(await store()));
  assert.deepEqual(channels(before, after, 'Saved as playlist'), ['toast'], 'one press, one channel, the one with the Undo: ' + JSON.stringify(after));
  assert.match(after.toast, /Favourites/, 'the answer names the playlist: ' + JSON.stringify(after.toast));
  assert.equal(after.undo, true, 'and carries the Undo: ' + JSON.stringify(after));

  // B. The .m3u import: the card line says what arrived, and no toast repeats it.
  await seed([], { queue: [], favs: [], later: [], hist: [] });
  await p.evaluate(() => window.location.reload());
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  const m3u = '/tmp/w9/import11281.m3u8';
  fs.writeFileSync(m3u, '#EXTM3U\n#EXTINF:100,One\nhttps://www.youtube.com/watch?v=aaaaaaaaaaa\n#EXTINF:100,Two\nhttps://www.youtube.com/watch?v=bbbbbbbbbbb\n');
  before = await said();
  await p.setInputFiles('#plImportFile', m3u);
  after = await settle(before);
  assert.equal((await store()).length, 1, 'the import made a playlist: ' + JSON.stringify(await store()));
  assert.deepEqual(channels(before, after, 'Imported playlist'), ['card'], 'one press, one channel, the card line that carries the counts: ' + JSON.stringify(after));
  assert.match(after.card, /2/, 'the answer says how many videos arrived: ' + JSON.stringify(after.card));

  assert.deepEqual(errors, []);
  console.log('PASS Save as playlist and the import each answer once, on the channel that carries the answer');
}).catch(e => { console.error(e); process.exitCode = 1; });
