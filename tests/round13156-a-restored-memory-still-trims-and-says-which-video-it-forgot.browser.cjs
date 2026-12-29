// Round 13156 (w3-storage): a restored per-video memory keeps its order, so the cap still trims and still says which video went.
//
// The backup carried the maps of the rotation, picture and speed memories but not their order keys - only the A/B and zoom
// memories had theirs, because those two were the ones rounds 281 and 369 fixed. A restore therefore brought the records back
// with an empty order, and that is worse than lost metadata: touch() pushes one id into an empty order, the trim compares
// order.length (1) to the cap, and nothing is ever evicted. Measured before the fix: a full store of 30, exported and imported
// back, was 30 records with no order, and one save took it to 31 records and an order of 1 - the cap dead, and round 13129's
// notice unable to fire because nothing was dropped to name.
//
// What the guard does is the round trip a person does: export with the memories full, wipe, import, then use the app - open a
// video and click the rotation chip - and requires the cap to trim oldest-first AND the notice to name the video that went.
// The missing keys are the cause; the dead cap is the defect, and the assertion is on the defect.
//
// GUARD-BUDGET: 150 s - it boots the page, exports once, imports once, opens a fixture video and drives a save.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const SIX = ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];
const FULL = 30;

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const ids = []; for (let i = 0; i < FULL; i++) ids.push('vid' + String(i).padStart(7, '0'));
  await p.evaluate(({ ids }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const three = ids.slice(0, 3);
    const map = (v) => { const o = {}; ids.forEach((id) => { o[id] = v; }); return JSON.stringify(o); };
    const small = (v) => { const o = {}; three.forEach((id) => { o[id] = v; }); return JSON.stringify(o); };
    // The rotation memory is the full one: 30 records with an order that says which is oldest.
    localStorage.setItem('vp-rotmem.v1', map(90)); localStorage.setItem('vp-rotmem.v1.o', JSON.stringify(ids));
    localStorage.setItem('vp-picmem.v1', small({ b: 1, c: 1, s: 1 })); localStorage.setItem('vp-picmem.v1.o', JSON.stringify(three));
    localStorage.setItem('vp-speedmem.v1', small(1.5)); localStorage.setItem('vp-speedmem.v1.o', JSON.stringify(three));
    localStorage.setItem('vp-abmem.v1', small({ a: 5, b: 10 })); localStorage.setItem('vp-abmem.v1.o', JSON.stringify(three));
    localStorage.setItem('vp-zoommem.v1', small(1.3)); localStorage.setItem('vp-zoommem.v1.o', JSON.stringify(three));
    localStorage.setItem('vp-vmem.v1', small({ speed: 1.25, vol: 0.4, ts: Date.now() }));
  }, { ids });
  await boot();
  await p.waitForTimeout(1200);

  const dl = p.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  await p.evaluate(() => { const b = document.getElementById('libExport'); if (b) b.click(); });
  const download = await dl;
  assert.ok(download, 'the export produced a download');
  const path = await download.path();
  const file = JSON.parse(fs.readFileSync(path, 'utf8'));
  const settings = file.settings || {};

  await p.evaluate(({ six }) => { six.forEach((k) => { localStorage.removeItem(k); localStorage.removeItem(k + '.o'); }); }, { six: SIX });
  await p.setInputFiles('#libImportFile', path);
  await p.waitForTimeout(2500);

  // Now use the app the way a person does after a restore: open a video and let one save happen.
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1200);
  const clicked = await p.evaluate(() => { const b = document.getElementById('rotMemBtn279'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the rotation chip was there: ' + JSON.stringify(clicked));
  await p.waitForTimeout(1800);

  const after = await p.evaluate(() => {
    const m = JSON.parse(localStorage.getItem('vp-rotmem.v1') || '{}');
    const o = JSON.parse(localStorage.getItem('vp-rotmem.v1.o') || '[]');
    return { map: Object.keys(m).length, order: o.length, keys: Object.keys(m), cap: window.__vpMemVideosMax13129, toast: (document.getElementById('vpToast') || {}).textContent || '' };
  });
  assert.equal(after.cap, 25, 'the cap the app reads is the one this round measured (' + after.cap + ')');
  assert.equal(after.map, after.cap, 'after a restore and one save the memory is back inside its cap: ' + JSON.stringify({ map: after.map, order: after.order }));
  const oldest = ids.slice(0, FULL - after.cap + 1);
  const survivors = oldest.filter((id) => after.keys.indexOf(id) >= 0);
  assert.deepEqual(survivors, [], 'and the videos it dropped are the oldest ones, in order: ' + JSON.stringify(survivors));
  assert.ok(/This memory holds 25 videos/.test(after.toast) && /vid0000000/.test(after.toast),
    'and it says which video it forgot, by id: ' + JSON.stringify(after.toast));

  const carried = ['vp-rotmem.v1.o', 'vp-picmem.v1.o', 'vp-speedmem.v1.o'].filter((k) => !(k in settings));
  assert.deepEqual(carried, [], 'the file carries all three order keys - the cause of the dead cap: ' + JSON.stringify(carried));
  const back = await p.evaluate(() => ['vp-picmem.v1.o', 'vp-speedmem.v1.o', 'vp-abmem.v1.o', 'vp-zoommem.v1.o'].map((k) => k + ':' + (localStorage.getItem(k) ? 'yes' : 'no')));
  assert.ok(back.every((x) => /:yes$/.test(x)), 'and every order key survives the trip: ' + JSON.stringify(back));

  assert.deepEqual(errors, []);
  console.log('PASS a restored memory keeps its order, trims to the cap oldest-first, and names the video it forgot');
}).catch((e) => { console.error(e); process.exitCode = 1; });
