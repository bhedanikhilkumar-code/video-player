// Round 13160 (w19): the volume slider follows a refused save instead of keeping the level the app did not take.
//
// Round 8771 already reverts the in-memory volume to what the store holds when the write is refused, and the label
// repaints from that - but the slider kept the refused value, so it read 55% beside a label reading 30%, the player
// stayed at 30, and the number a person had just set was not the number the app had. The guard drives the same refusal
// at the same call site (setItem for vp-prefs.v1 throws QuotaExceededError, one key, nothing else touched) and holds
// the promise the app makes: after a refused save the slider, the label and the store all say the same thing, and the
// app says its storage sentence so the person knows why. It also checks the healthy path, so a slider pinned to one
// value cannot pass.
const assert = require('node:assert');
const fakeSavedVideo = require('./fake-saved-video.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const setVol = (n) => p.evaluate((x) => { const v = document.getElementById('vol'); v.value = x; v.dispatchEvent(new Event('input', { bubbles: true })); v.dispatchEvent(new Event('change', { bubbles: true })); }, n);
  const state = () => p.evaluate(() => ({
    slider: document.getElementById('vol').value,
    label: (document.getElementById('volLabel') || {}).textContent,
    stored: (function () { try { return (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}') || {}).volume; } catch (e) { return 'unreadable'; } })(),
    said: (function () {
      var txt = ['vpToast', 'libError', 'libSayNear', 'volLabel'].map(function (id) { var el = document.getElementById(id); return el ? (el.innerText || el.textContent || '') : ''; }).join('\n');
      return (txt.match(/[^\n]*Could not save[^\n]*/g) || []).length;
    })(),
  }));
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(800);
  await fakeSavedVideo({ p });
  await p.waitForTimeout(600);

  // 1. the healthy path: the slider, the label and the store agree on the level the person set
  await setVol(30);
  await p.waitForTimeout(1200);
  const ok = await state();
  assert.equal(ok.slider, '30', 'with a working store the slider shows the level that was set: ' + JSON.stringify(ok));
  assert.equal(ok.label, '30%', 'and the label agrees with it: ' + JSON.stringify(ok));
  assert.equal(ok.stored, 30, 'and the store holds it: ' + JSON.stringify(ok));

  // 2. the store refuses the next write, at the same call site a full device refuses it
  await p.evaluate(() => {
    window.__refused = 0;
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-prefs.v1') { window.__refused++; const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });
  await setVol(55);
  await p.waitForTimeout(2200);
  const refused = await state();
  assert.ok(await p.evaluate(() => window.__refused > 0), 'the refusal was produced at the write the slider makes: ' + JSON.stringify(refused));
  assert.equal(refused.stored, 30, 'the store kept the level it had, so the save really was refused: ' + JSON.stringify(refused));
  assert.equal(refused.slider, '30', 'the slider shows the level the app actually has, not the one it refused: ' + JSON.stringify(refused));
  assert.equal(refused.label, '30%', 'and the label says the same thing beside it: ' + JSON.stringify(refused));
  assert.ok(refused.said > 0, 'and the app says its storage sentence, so the person knows the setting did not stick: ' + JSON.stringify(refused));

  // 3. a reload does not resurrect the refused level anywhere
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  const after = await state();
  assert.equal(after.slider, '30', 'after a reload the slider is still the stored level: ' + JSON.stringify(after));
  assert.equal(after.label, '30%', 'and the label with it: ' + JSON.stringify(after));
  assert.equal(after.stored, 30, 'and the store was never written: ' + JSON.stringify(after));

  console.log('PASS a refused volume save leaves the slider, the label and the store saying the same thing, and says why');
}).catch((e) => { console.error(e); process.exitCode = 1; });
