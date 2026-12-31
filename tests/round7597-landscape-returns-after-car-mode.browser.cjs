// Round 7597: the landscape stage comes back when whatever covered it goes away.
// The stage only looked again on a resize, a visibility change or a play/pause. Opening car mode over a playing
// video in landscape suppressed the stage, and closing car mode then left the person on the page, sideways, with
// nothing to bring the picture back short of turning the phone again. Leaving car mode now puts it back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const st = () => p.evaluate(() => ({ stage: document.documentElement.classList.contains('vp-land-on'), car: !!document.getElementById('vpCar287'), exit: !!document.getElementById('landExit7578'), iw: innerWidth, ih: innerHeight }));

  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  const bytes = await p.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90;
    const rec = new MediaRecorder(cv.captureStream(10), { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => rec.onstop = r);
    rec.start(); let i = 0;
    await new Promise(r => { const t = setInterval(() => { cv.getContext('2d').fillRect(0, 0, 160, 90); if (i++ > 110) { clearInterval(t); r(); } }, 80); });
    rec.stop(); await done;
    return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
  });
  await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
  await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 15000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play(); });
  await p.waitForFunction(() => !lpVideo.paused, null, { timeout: 10000 });

  // Sideways with car mode over it: no stage.
  await p.evaluate(() => document.getElementById('carBtn287').click());
  await p.waitForTimeout(600);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(700);
  const withCar = await st();
  assert.equal(withCar.car, true, 'car mode is open for the test');
  assert.equal(withCar.stage, false, 'the stage stays out of car mode\'s way');

  // Leaving car mode brings the picture back, with no resize to prompt it.
  await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
  await p.waitForTimeout(900);
  const after = await st();
  assert.equal(after.car, false, 'car mode is closed');
  assert.equal(after.stage, true, 'the stage comes back on its own after car mode');
  assert.equal(after.exit, true, 'with its way back');

  console.log('PASS leaving car mode brings the landscape stage back without another turn of the phone');
});
