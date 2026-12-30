// Round 12856 (playlists lane): eight announcements printed a video's stored title, so a renamed video was announced by its
// old name at the moment it started. This guard renames a video that is in the queue, presses Shuffle play and the queue's
// Surprise me, and reads the toast each time.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true,
      customNames480: { bbbbbbbbbbb: 'Renamed lecture', ccccccccccc: 'Later lecture' } }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'bbbbbbbbbbb', title: 'Old stored title' }, { id: 'ccccccccccc', title: 'Old later title' }],
      favs: [], later: [{ id: 'ccccccccccc', title: 'Old later title', ts: Date.now() }],
      hist: [{ id: 'bbbbbbbbbbb', title: 'Old stored title', dur: 600 }, { id: 'ccccccccccc', title: 'Old later title', dur: 600 }] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const toastText = () => p.evaluate(() => { const t = document.querySelector('#vpToast .vp-toast-text3391') || document.querySelector('#vpToast'); return t ? (t.textContent || '').trim() : ''; });
  const clearToast = () => p.evaluate(() => { const t = document.querySelector('#vpToast'); if (t) t.textContent = ''; });
  await clearToast();
  await p.click('#shufflePlayBtn');
  await p.waitForTimeout(600);
  const shuffle = await toastText();
  console.log('SHUFFLE: ' + JSON.stringify(shuffle));
  await clearToast();
  const surprised = await p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => (x.getAttribute('aria-label') || '').indexOf('Surprise me in the queue') === 0)[0];
    if (!b) return 'no surprise button';
    b.click(); return b.getAttribute('aria-label');
  });
  await p.waitForTimeout(700);
  const surprise = await toastText();
  console.log('SURPRISE: ' + JSON.stringify(surprise) + ' via ' + JSON.stringify(surprised));
  assert.ok(/Renamed lecture|Later lecture/.test(shuffle), 'the shuffle toast names the video the way the app does: ' + JSON.stringify(shuffle));
  assert.ok(/Renamed lecture|Later lecture/.test(surprise), 'the surprise toast names the video the way the app does: ' + JSON.stringify(surprise));
});
