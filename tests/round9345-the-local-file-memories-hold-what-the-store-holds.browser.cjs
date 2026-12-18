const assert = require('node:assert/strict');
// Round 9345: the three local-file memories - speed (vp-lpspeeds.v1), volume (vp-lpvols.v1) and EQ (vp-lpeqs.v1) -
// each wrote inside a bare try/catch, kept the value whatever the device did, and returned nothing, so a refused
// write left the map claiming a setting the device had dropped and the next open of that file re-applied it and
// said so. Each also dropped the oldest file at its 30 cap without a word, which round 7643 had already settled for
// the per-video store.
//
// Both halves are driven through the app's own controls, and the toasts are read from a record rather than raced:
//   1. the cap, on all three stores - seed 30 files, open a 31st, and each store must name the file it forgot.
//   2. the refused write, on the volume store - a refused save must leave the map holding what the store holds, so
//      the next open says the stored value instead of the one that was refused. The three writers are the same seven
//      lines, so one of them carries this half and the header says so rather than implying all three were driven.
require('./round538-harness.cjs')(async ({ p, c, boot, pref, errors }) => {
  const fixture = require('./round799-sqrt-fixture.cjs')();
  const openFile = async (name) => {
    await p.locator('#lpFile').setInputFiles(Object.assign({}, fixture, { name: name }));
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  };
  // The toast is read where the app writes it - #vpToast - because the app calls its own closure, so replacing
  // window.toast catches nothing. Waiting for the text also rides the queue: a note that has to wait its turn shows.
  const said = (re) => p.waitForFunction((r) => new RegExp(r).test((document.getElementById('vpToast') || {}).textContent || ''), re, { timeout: 12000 });
  const toastText = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const store = (key) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key);
  const setVol = (v) => p.evaluate((x) => { const g = document.getElementById('lpGain'); g.value = String(x); g.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const setEq = (v) => p.evaluate((x) => { const b = document.getElementById('lpEqB'); b.value = String(x); b.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const seedCap = async (keys) => {
    const pr = await pref();
    pr.lpSpdMem299 = true; pr.lpVolMem301 = true; pr.lpEqMem302 = true;
    await p.evaluate(([k, pj]) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pj));
      const spd = {}, vol = {}, eq = {};
      k.forEach(function (n, i) { spd[n] = 1 + i * 0.01; vol[n] = 110 + i; eq[n] = [i % 5 - 2, 0, 0]; });
      localStorage.setItem('vp-lpspeeds.v1', JSON.stringify(spd));
      localStorage.setItem('vp-lpvols.v1', JSON.stringify(vol));
      localStorage.setItem('vp-lpeqs.v1', JSON.stringify(eq));
    }, [keys, pr]);
    await boot();
  };

  // ---- 1. the cap, all three stores: seed 30, open a 31st, and each must name the file it forgot.
  const thirty = [];
  for (let i = 0; i < 30; i++) thirty.push('seed' + String(i).padStart(2, '0') + '|100|1');
  await seedCap(thirty);
  await openFile('mem9345-cap.mp4');

  await p.evaluate(() => window.__vpMemSpeed299(1.5));
  try { await said('Local-file speed memory is full at 30 files - forgot the speed for seed00\\.'); }
  catch (e) { assert.fail('the speed memory must say which file the 30-file cap forgot, but the note said: ' + await toastText()); }
  const spdStore = await store('vp-lpspeeds.v1');
  assert.equal(spdStore['seed00|100|1'], undefined, 'the file the notice named is the one that went');

  await setVol(140);
  try { await said('Local-file volume memory is full at 30 files - forgot the volume for seed00\\.'); }
  catch (e) { assert.fail('the volume memory must say which file the 30-file cap forgot, but the note said: ' + await toastText()); }

  await setEq(4);
  try { await said('Local-file EQ memory is full at 30 files - forgot the EQ for seed00\\.'); }
  catch (e) { assert.fail('the EQ memory must say which file the 30-file cap forgot, but the note said: ' + await toastText()); }
  const eqStore = await store('vp-lpeqs.v1');
  assert.equal(eqStore['seed00|100|1'], undefined, 'the file the EQ notice named is the one that went');
  assert.equal(Object.keys(eqStore).length, 30, 'the cap still holds 30 files after the drop');

  // ---- 2. the refused write, volume store: the map holds what the store holds.
  const pr2 = await pref();
  await p.evaluate((pj) => {
    localStorage.removeItem('vp-lpspeeds.v1'); localStorage.removeItem('vp-lpvols.v1'); localStorage.removeItem('vp-lpeqs.v1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pj));
  }, pr2);
  await boot();
  await openFile('mem9345-kept.mp4');
  await setVol(120);
  await p.waitForTimeout(300);
  const keptKey = Object.keys(await store('vp-lpvols.v1') || {})[0];
  assert.ok(keptKey, 'the first save landed, so the store holds the file');

  await p.evaluate((k) => {
    const real = Storage.prototype.setItem;
    window.__real9345 = real;
    Storage.prototype.setItem = function (key, val) { if (key === k) throw new Error('QuotaExceededError'); return real.call(this, key, val); };
  }, 'vp-lpvols.v1');
  await setVol(130);
  await p.waitForTimeout(300);
  const afterRefusal = await store('vp-lpvols.v1');
  assert.equal(afterRefusal[keptKey], 120, 'the refused write left the store holding the value it already had');

  // The refusal is recorded; the key is allowed again so the apply's own save does not refill the note line with
  // storage warnings. The apply is then driven by the event the browser fires when a file's metadata loads, which is
  // the path a real open takes; selecting the same file twice does not re-fire it in this fixture.
  await p.evaluate(() => { Storage.prototype.setItem = window.__real9345; });
  await p.evaluate(() => lpVideo.dispatchEvent(new Event('loadedmetadata')));
  // Read the slider rather than the note: the refusal raised the storage warning, which holds the note line, so a
  // claim queued behind it is not evidence either way. The slider is the state the person sees, and the remembered
  // value reaches it through the app's own apply path on the file's own metadata.
  await p.waitForFunction(() => Math.round(Number((document.getElementById('lpGain') || {}).value)) === 120, null, { timeout: 12000 })
    .catch(async () => { assert.fail('the next open must apply the value the device holds (120%), not the refused one, but the slider reads ' + await p.evaluate(() => (document.getElementById('lpGain') || {}).value)); });

  assert.deepEqual(errors, []);
  console.log('PASS the local-file memories hold what the store holds, and say what the cap forgets');
}).catch(e => { console.error(e); process.exitCode = 1; });
