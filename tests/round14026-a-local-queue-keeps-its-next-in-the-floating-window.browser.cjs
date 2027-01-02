// GUARD-BUDGET: 90 s - two boots: a two-file local queue stepped from the card while the floating window is up, then one file.
// Round 14026 (lane 13): a local queue keeps its next in the floating window.
//
// Measured on the tip: with two local files playing, the app registered play, pause, the three seeks AND previoustrack/nexttrack on
// the media card - and about a second later app-1's paint of the same card cleared the two track actions, because its link queue
// held fewer than two rows. The window that draws those two buttons is the picture-in-picture window, so a local queue floating in
// it had no Next. The instrument is the one that was settled: wrap navigator.mediaSession.setActionHandler AFTER boot and BEFORE
// anything loads, record every call in order, and press the captured handler the way the OS does.
//
// What is asserted is the STEP, not the presence of a handler: a handler that answers somewhere else (the page's link-queue chips,
// the older fallback) is registered too, and the claim here is that the floating window's next moves the file in front. That also
// keeps the guard honest about the repeat and shuffle prefs, which change what the app can step to and are not this round's subject.
const assert = require('node:assert/strict');
const path = require('node:path');

const WRAP = () => {
  window.__msLog = [];
  window.__ms = {};
  const ms = navigator.mediaSession;
  const orig = ms.setActionHandler.bind(ms);
  ms.setActionHandler = function (a, fn) { window.__msLog.push(a + (fn ? '+on' : '-off')); if (fn) window.__ms[a] = fn; else delete window.__ms[a]; return orig(a, fn); };
};

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const state = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const m = navigator.mediaSession.metadata;
    return { pip: !!document.pictureInPictureElement, t: v ? Math.round(v.currentTime * 10) / 10 : null,
      title: m ? m.title : null, album: m ? m.album : null, src: String(v && v.currentSrc || '').slice(-8),
      paused: v ? v.paused : null, err: v && v.error ? v.error.code : null };
  });
  const boot = async (files) => {
    await p.evaluate(WRAP);
    await p.setInputFiles('#lpFile', files);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.videoWidth > 0; },null,  { timeout: 20000 });
    await p.waitForTimeout(900);
    await p.evaluate(async () => { const v = document.getElementById('lpVideo'); try { await v.play(); } catch (e) {} });
    await p.waitForTimeout(2600); // past the paint that used to clear the two
  };
  const press = (name) => p.evaluate((n) => { try { window.__ms[n] && window.__ms[n](); } catch (e) { window.__e1 = String(e).slice(0, 80); } }, name);

  // ---- case 1: two local files, the card's next and previous pressed while the window is up
  await boot([path.join(__dirname, 'round9218-thirty-seconds.mp4'), path.join(__dirname, 'round9248-black-thirty-seconds.mp4')]);
  const before = await state();
  await p.evaluate(() => { const b = document.getElementById('lpPip'); if (b) b.click(); });
  await p.waitForTimeout(1400);
  const inPip = await state();
  await press('nexttrack');
  await p.waitForTimeout(1200);
  const mid = await state();
  await p.waitForTimeout(2800);
  const after = await state();
  await press('previoustrack');
  await p.waitForTimeout(1200);
  const back1 = await state();
  await p.waitForTimeout(2000);
  const back = await state();

  // ---- case 2: one local file - pressing the card's next must move nothing
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1800);
  await boot([path.join(__dirname, 'round9248-black-thirty-seconds.mp4')]);
  const oneBefore = await state();
  await press('nexttrack');
  await p.waitForTimeout(2000);
  const oneAfter = await state();

  console.log('before ' + JSON.stringify(before) + '\nin pip ' + JSON.stringify(inPip) + '\nmid ' + JSON.stringify(mid) +
              '\nafter next ' + JSON.stringify(after) + '\nafter previous ' + JSON.stringify(back1) + '\nback ' + JSON.stringify(back) +
              '\none before ' + JSON.stringify(oneBefore) + '\none after next ' + JSON.stringify(oneAfter));

  assert.equal(before.title, 'round9218-thirty-seconds', 'the first file is the one in front: ' + JSON.stringify(before));
  assert.equal(before.album, '1 of 2', 'and the card says so: ' + JSON.stringify(before));
  assert.equal(inPip.pip, true, 'the window is up before the press: ' + JSON.stringify(inPip));

  // The press the floating window makes: the file steps, and the window comes back on the new file (round 13228).
  assert.equal(after.title, 'round9248-black-thirty-seconds', 'the card\'s next moved to the second file: ' + JSON.stringify(before) + ' -> ' + JSON.stringify(after));
  assert.equal(after.album, '2 of 2', 'and the card says where it is: ' + JSON.stringify(after));
  assert.notEqual(after.src, before.src, 'and the element is the other file: ' + JSON.stringify(before) + ' -> ' + JSON.stringify(after));
  assert.equal(after.paused, false, 'and it is playing: ' + JSON.stringify(after));
  assert.equal(after.pip, true, 'and the floating window came back on the new file: ' + JSON.stringify(mid) + ' -> ' + JSON.stringify(after));

  // And back: the card's previous steps the same list the other way.
  assert.equal(back.title, 'round9218-thirty-seconds', 'the card\'s previous went back to the first file: ' + JSON.stringify(after) + ' -> ' + JSON.stringify(back1) + ' -> ' + JSON.stringify(back));
  assert.equal(back.album, '1 of 2', 'and the card says where it is: ' + JSON.stringify(back));

  // One file: there is nowhere to step, so the press must move nothing rather than answer somewhere else.
  assert.equal(oneAfter.title, oneBefore.title, 'one local file: the card\'s next moved nothing: ' + JSON.stringify(oneBefore) + ' -> ' + JSON.stringify(oneAfter));
  assert.equal(oneAfter.src, oneBefore.src, 'and the element is the same file: ' + JSON.stringify(oneBefore) + ' -> ' + JSON.stringify(oneAfter));
  assert.equal(oneAfter.paused, false, 'and it is still playing: ' + JSON.stringify(oneAfter));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
