// Round 13134 (w3-storage): the complete-forget clears the running page too, for all six per-video memories.
//
// Round 0's sibling fixed the zoom and the speed memory by forgetting them through the modules that own them. The four older
// stores - vp-vmem, vp-abmem, vp-rotmem, vp-picmem - were still cleared in localStorage only, and every one of them keeps a
// copy in the running page: each module's own interval re-applies mem[curId] when the video opens and the next save writes the
// memory straight back. So "Forgot everything about this video." was still false after a forget with no reload.
//
// What the guard pins, and where it must fail on the base: the RUNNING page, not storage. Storage was already cleared for these
// four before this round, so a guard that stopped there would pass on the base. It asserts, per store: the video is gone from
// storage, a save after the forget writes the new video and does not carry the forgotten one back, the module answers "had:
// false" when asked to forget it a second time, and the Undo puts it back with its value and its order key.
//
// GUARD-BUDGET: 150 s - it boots the page, opens a fixture video, clicks a chip, answers a confirm and drives six modules.
const assert = require('node:assert/strict');

const ID = 'dQw4w9WgXcQ';
const OTHER = 'zzzOther0001';
const STORES = ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];
const HOOKS = [
  ['vmem', '__vpVmemForget13134', '__vpVmemRestore13134'],
  ['abmem', '__vpAbMemForget13134', '__vpAbMemRestore13134'],
  ['rotmem', '__vpRotMemForget13134', '__vpRotMemRestore13134'],
  ['picmem', '__vpPicMemForget13134', '__vpPicMemRestore13134'],
  ['zoommem', '__vpZoomMemForget13133', '__vpZoomMemRestore13133'],
  ['speedmem', '__vpSpeedMemForget278', '__vpSpeedMemRestore278'],
];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ id }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id, title: 'fixture video' }], later: [], favs: [], hist: [{ id, title: 'fixture video', t: Date.now() }] }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [id]: { speed: 1.25, vol: 0.4, ts: Date.now() } }));
    localStorage.setItem('vp-abmem.v1', JSON.stringify({ [id]: { a: 5, b: 10 } }));
    localStorage.setItem('vp-abmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-rotmem.v1', JSON.stringify({ [id]: 90 }));
    localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-picmem.v1', JSON.stringify({ [id]: { b: 1, c: 1, s: 1 } }));
    localStorage.setItem('vp-picmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ [id]: 1.3 }));
    localStorage.setItem('vp-zoommem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [id]: 1.5 }));
    localStorage.setItem('vp-speedmem.v1.o', JSON.stringify([id]));
  }, { id: ID });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100, id: ID });
  await p.waitForTimeout(1200);

  const present = () => p.evaluate(({ ks, id }) => ks.filter((k) => (localStorage.getItem(k) || '').indexOf(id) >= 0), { ks: STORES, id: ID });
  const started = await present();
  assert.equal(started.length, STORES.length, 'every one of the six memories started with the video: ' + JSON.stringify(started));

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

  assert.deepEqual(await present(), [], 'all six memories are gone from storage');

  const saved = await p.evaluate(({ other }) => {
    if (typeof window.__vpAbMemRestore13134 !== 'function') return 'no hook';
    window.__vpAbMemRestore13134(other, { a: 1, b: 2 });
    return JSON.parse(localStorage.getItem('vp-abmem.v1') || '{}');
  }, { other: OTHER });
  assert.notEqual(saved, 'no hook', 'the abmem module can be driven to save: ' + JSON.stringify(saved));
  assert.ok(saved[OTHER], 'a save after the forget wrote the new video: ' + JSON.stringify(saved));
  assert.ok(!saved[ID], 'and did not carry the forgotten video back: ' + JSON.stringify(saved));

  const asked = await p.evaluate(({ hooks, id }) => hooks.map(([name, forget]) => {
    if (typeof window[forget] !== 'function') return name + ':no hook';
    const r = window[forget](id);
    return name + ':' + (r && r.had === false ? 'gone' : 'still there ' + JSON.stringify(r));
  }), { hooks: HOOKS, id: ID });
  const stillThere = asked.filter((x) => !/:gone$/.test(x));
  assert.deepEqual(stillThere, [], 'the running page forgot every one of them, not only the store: ' + JSON.stringify(asked));

  const undone = await p.evaluate(() => {
    const b = document.getElementById('vpToastUndo') || Array.from(document.querySelectorAll('#vpToast button')).find((x) => /undo/i.test(x.textContent));
    if (!b) return 'no undo';
    b.click(); return 'clicked';
  });
  assert.equal(undone, 'clicked', 'the Undo chip was there: ' + JSON.stringify(undone));
  await p.waitForTimeout(1800);

  const back = await p.evaluate(({ id }) => {
    const get = (k) => JSON.parse(localStorage.getItem(k) || '{}');
    const order = (k) => JSON.parse(localStorage.getItem(k + '.o') || '[]');
    return {
      vmem: get('vp-vmem.v1')[id], abmem: get('vp-abmem.v1')[id], rotmem: get('vp-rotmem.v1')[id],
      picmem: get('vp-picmem.v1')[id], zoommem: get('vp-zoommem.v1')[id], speedmem: get('vp-speedmem.v1')[id],
      abOrder: order('vp-abmem.v1').indexOf(id), rotOrder: order('vp-rotmem.v1').indexOf(id),
      picOrder: order('vp-picmem.v1').indexOf(id), zoomOrder: order('vp-zoommem.v1').indexOf(id), speedOrder: order('vp-speedmem.v1').indexOf(id),
    };
  }, { id: ID });
  assert.equal(back.zoommem, 1.3, 'the Undo put the zoom back: ' + JSON.stringify(back));
  assert.equal(back.speedmem, 1.5, 'and the speed: ' + JSON.stringify(back));
  assert.equal(back.rotmem, 90, 'and the rotation: ' + JSON.stringify(back));
  assert.ok(back.abmem && back.abmem.a === 5 && back.abmem.b === 10, 'and the A-B loop: ' + JSON.stringify(back));
  assert.ok(back.picmem && back.picmem.b === 1, 'and the picture look: ' + JSON.stringify(back));
  assert.ok(back.vmem && back.vmem.speed === 1.25, 'and the per-video settings: ' + JSON.stringify(back));
  assert.ok(back.abOrder >= 0 && back.rotOrder >= 0 && back.picOrder >= 0 && back.zoomOrder >= 0 && back.speedOrder >= 0,
    'and every order key came back with it: ' + JSON.stringify(back));

  assert.deepEqual(errors, []);
  console.log('PASS the complete-forget clears the running page for all six memories, a save after it stays clean, and the Undo puts all six back with their order keys');
}).catch((e) => { console.error(e); process.exitCode = 1; });
