// Round 12582: the Undo under "Forgot everything about this video." restored half of it.
//
// 12558 made the forget reach the timed note, the photo note, the voice note and the lyric timing. The Undo beside it still put
// back only the stores it knew about, so it said "Everything restored." over four notes that stayed gone - a false claim the fix
// created and this one closes.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [{ id: 'dQw4w9WgXcQ', title: 'fixture video', t: Date.now() }], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 5, name: 'intro' }] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: 'a typed note' }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 5, x: 'timed note', w: 1 }] }));
    localStorage.setItem('vp-lyr-sync.v1', JSON.stringify({ dQw4w9WgXcQ: [1, 5] }));
    localStorage.setItem('vp-vphotos.v1', JSON.stringify({ dQw4w9WgXcQ: { d: 'data:image/png;base64,iVBORw0KGgo=', t: 1 } }));
    localStorage.setItem('vp-vnotes.v1', JSON.stringify({ dQw4w9WgXcQ: { d: 'data:audio/webm;base64,AAAA', t: 1, sec: 3 } }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1000);
  const KEYS = ['vp-marks.v1','vp-notes.v1','vp-tnotes306.v1','vp-lyr-sync.v1','vp-vphotos.v1','vp-vnotes.v1'];
  const read = () => p.evaluate((ks) => ks.map(k => k + ':' + (localStorage.getItem(k) || '')), KEYS);
  assert.ok((await read()).every(x => x.indexOf('dQw4w9WgXcQ') >= 0), 'every store started with the video');
  await p.evaluate(() => { const b = document.getElementById('forgetVid281'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const confirmed = await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (!bg) return 'no prompt'; const ok = Array.from(bg.querySelectorAll('button')).find(x => /forget/i.test(x.textContent)); if (!ok) return 'no ok'; ok.click(); return 'confirmed'; });
  assert.equal(confirmed, 'confirmed', 'the forget was confirmed: ' + JSON.stringify(confirmed));
  await p.waitForTimeout(1800);
  const gone = await read();
  assert.deepEqual(gone.filter(x => x.indexOf('dQw4w9WgXcQ') >= 0), [], 'the forget cleared every store: ' + JSON.stringify(gone.filter(x => x.indexOf('dQw4w9WgXcQ') >= 0)));
  const undone = await p.evaluate(() => { const b = document.getElementById('vpToastUndo') || Array.from(document.querySelectorAll('#vpToast button')).find(x => /undo/i.test(x.textContent)); if (!b) return 'no undo'; b.click(); return 'clicked'; });
  assert.equal(undone, 'clicked', 'the Undo chip was there: ' + JSON.stringify(undone));
  await p.waitForTimeout(1800);
  const back = await read();
  const missing = back.filter(x => x.indexOf('dQw4w9WgXcQ') < 0);
  assert.deepEqual(missing, [], 'the Undo put every store back: ' + JSON.stringify(missing));
  assert.deepEqual(errors, []);
  console.log('PASS the undo puts every store back');
}).catch(e => { console.error(e); process.exitCode = 1; });
