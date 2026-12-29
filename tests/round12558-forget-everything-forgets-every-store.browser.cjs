// Round 12558: "Forget everything about this video" forgot about half of it.
//
// Measured: one video with a moment, a typed note, a timed note, a lyric timing, a photo note and a voice note; Forget the playing
// video said "Forgot everything about this video." and the moments and typed note went, while the timed note, the lyric timing, the
// photo note and the voice note all stayed in their stores. The video stays in the queue, so loading it again showed the timed note
// and the photo and played the voice note - most of what the person made was still there under a sentence saying it was gone.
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
  const before = await p.evaluate(() => ['vp-marks.v1','vp-notes.v1','vp-tnotes306.v1','vp-lyr-sync.v1','vp-vphotos.v1','vp-vnotes.v1'].map(k => k + ':' + ((localStorage.getItem(k) || '').indexOf('dQw4w9WgXcQ') >= 0)));
  assert.ok(before.every(x => /:true$/.test(x)), 'every store started with the video in it: ' + JSON.stringify(before));
  const clicked = await p.evaluate(() => { const b = document.getElementById('forgetVid281'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the forget chip was there: ' + JSON.stringify(clicked));
  await p.waitForTimeout(1200);
  const confirmed = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg'); if (!bg) return 'no prompt';
    const ok = Array.from(bg.querySelectorAll('button')).find(x => /forget/i.test(x.textContent));
    if (!ok) return 'buttons: ' + Array.from(bg.querySelectorAll('button')).map(x => x.textContent).join('|');
    ok.click(); return 'confirmed';
  });
  assert.equal(confirmed, 'confirmed', 'the confirm was answered: ' + JSON.stringify(confirmed));
  await p.waitForTimeout(1800);
  const after = await p.evaluate(() => ['vp-marks.v1','vp-notes.v1','vp-tnotes306.v1','vp-lyr-sync.v1','vp-vphotos.v1','vp-vnotes.v1'].map(k => k + ':' + (localStorage.getItem(k) || '')));
  const left = after.filter(x => x.indexOf('dQw4w9WgXcQ') >= 0);
  assert.deepEqual(left, [], 'nothing about the video is left in any store: ' + JSON.stringify(left));
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(/Forgot everything/.test(toast), 'and the card says it forgot everything: ' + JSON.stringify(toast));
  assert.deepEqual(errors, []);
  console.log('PASS forget everything forgets the notes, the photo and the timing too');
}).catch(e => { console.error(e); process.exitCode = 1; });
