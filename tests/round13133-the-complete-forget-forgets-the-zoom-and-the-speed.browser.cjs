// Round 13133 (w3-storage): the complete-forget chip forgot the zoom and the speed memory too.
//
// "Forget the playing video" cleared four per-video stores - vp-vmem, vp-abmem, vp-rotmem, vp-picmem - while its own sentence
// says the per-video memories go. The zoom memory (vp-zoommem.v1, round 357) and the speed chip's store (vp-speedmem.v1, round
// 278) were added to the Remembered videos card and never to this chip, so "Forgot everything about this video." left both
// behind: the video came back at its saved speed and its saved zoom, and the card listed it again. This is the third pass over
// that list in the same direction - the card was fixed twice, the chip never.
//
// What the guard pins, and what it must fail on: a video with a speed AND a zoom in both stores is forgotten from both, and the
// Undo puts both back with their values and their order keys. It asserts the two stores, not a count of stores, so a fix that
// cleared six wrong ones could not pass it.
//
// GUARD-BUDGET: 150 s - it boots the page, opens a fixture video, clicks a chip and answers a confirm, twice over.
const assert = require('node:assert/strict');

const ID = 'dQw4w9WgXcQ';
const KEYS = ['vp-speedmem.v1', 'vp-speedmem.v1.o', 'vp-zoommem.v1', 'vp-zoommem.v1.o'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ id }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id, title: 'fixture video' }], later: [], favs: [], hist: [{ id, title: 'fixture video', t: Date.now() }] }));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [id]: 1.5 }));
    localStorage.setItem('vp-speedmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ [id]: 1.3 }));
    localStorage.setItem('vp-zoommem.v1.o', JSON.stringify([id]));
  }, { id: ID });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100, id: ID });
  await p.waitForTimeout(1200);

  const read = () => p.evaluate((ks) => ks.map((k) => k + ':' + (localStorage.getItem(k) || '')), KEYS);
  const before = await read();
  assert.ok(before.every((x) => x.indexOf(ID) >= 0), 'both memories started with the video, and their order keys too: ' + JSON.stringify(before));

  const clicked = await p.evaluate(() => { const b = document.getElementById('forgetVid281'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the forget chip was there: ' + JSON.stringify(clicked));
  await p.waitForTimeout(1200);
  const confirmed = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg'); if (!bg) return 'no prompt';
    const ok = Array.from(bg.querySelectorAll('button')).find((x) => /forget/i.test(x.textContent));
    if (!ok) return 'buttons: ' + Array.from(bg.querySelectorAll('button')).map((x) => x.textContent).join('|');
    ok.click(); return 'confirmed';
  });
  assert.equal(confirmed, 'confirmed', 'the confirm was answered: ' + JSON.stringify(confirmed));
  await p.waitForTimeout(1800);

  const after = await read();
  const left = after.filter((x) => x.indexOf(ID) >= 0);
  assert.deepEqual(left, [], 'the speed and the zoom went with the rest of the video: ' + JSON.stringify(left));

  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(/Forgot everything/.test(toast), 'and the chip says it forgot everything: ' + JSON.stringify(toast));

  const second = await p.evaluate(({ id }) => (typeof window.__vpZoomMemForget13133 === 'function' ? window.__vpZoomMemForget13133(id) : 'no hook'), { id: ID });
  assert.ok(second && second.had === false, 'the running page forgot it too, not only the store: ' + JSON.stringify(second));

  const undone = await p.evaluate(() => {
    const b = document.getElementById('vpToastUndo') || Array.from(document.querySelectorAll('#vpToast button')).find((x) => /undo/i.test(x.textContent));
    if (!b) return 'no undo';
    b.click(); return 'clicked';
  });
  assert.equal(undone, 'clicked', 'the Undo chip was there: ' + JSON.stringify(undone));
  await p.waitForTimeout(1800);

  const back = await p.evaluate(({ id }) => ({
    speed: JSON.parse(localStorage.getItem('vp-speedmem.v1') || '{}')[id],
    speedOrder: JSON.parse(localStorage.getItem('vp-speedmem.v1.o') || '[]').indexOf(id),
    zoom: JSON.parse(localStorage.getItem('vp-zoommem.v1') || '{}')[id],
    zoomOrder: JSON.parse(localStorage.getItem('vp-zoommem.v1.o') || '[]').indexOf(id),
  }), { id: ID });
  assert.equal(back.speed, 1.5, 'the Undo put the speed back with its value: ' + JSON.stringify(back));
  assert.equal(back.zoom, 1.3, 'and the zoom with its value: ' + JSON.stringify(back));
  assert.ok(back.speedOrder >= 0, 'and the speed order key came back with it: ' + JSON.stringify(back));
  assert.ok(back.zoomOrder >= 0, 'and the zoom order key came back with it: ' + JSON.stringify(back));

  assert.deepEqual(errors, []);
  console.log('PASS the complete-forget forgets the zoom and the speed, and the Undo puts both back with their order keys');
}).catch((e) => { console.error(e); process.exitCode = 1; });
