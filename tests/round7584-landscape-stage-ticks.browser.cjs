// Round 7584: the stage gives one short tick when it takes the screen and one when it gives it back.
// Turning the phone is the only thing that opens the stage, and nothing else confirms it landed - the picture
// simply changes. Two ticks, one each way, through the app's own buzz helper, so they stay silent in Low-end
// mode, under reduced motion and where there is no vibrate API.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const ticks = () => p.evaluate(() => (window.__vib7584 || []).slice());
  const spy = () => p.evaluate(() => {
    window.__vib7584 = [];
    try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (v) { window.__vib7584.push(v); return true; } }); } catch (e) {}
    return typeof navigator.vibrate === 'function';
  });
  const play = async () => {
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
  };

  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await play();
  assert.equal(await spy(), true, 'the test can watch the vibrate call');
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(800);
  const inTicks = await ticks();
  assert.equal(inTicks.length, 1, `taking the screen ticks once (${JSON.stringify(inTicks)})`);
  assert.equal(typeof inTicks[0], 'number', 'with a short single tick');
  await p.evaluate(() => document.getElementById('landExit7578').click());
  await p.waitForTimeout(600);
  const outTicks = await ticks();
  assert.equal(outTicks.length, 2, `giving the page back ticks once more (${JSON.stringify(outTicks)})`);

  // Reduced motion: silent both ways.
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.evaluate(() => { window.__vib7584.length = 0; });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(800);
  assert.deepEqual(await ticks(), [], 'under reduced motion nothing buzzes');

  console.log('PASS the landscape stage ticks once when it takes the screen and once when it gives the page back, and stays silent under reduced motion');
});
