// Round 7602: real fullscreen and the landscape stage do not both own the screen.
// Measured before the fix: entering fullscreen with the stage up left both on at once - the fullscreen video with
// the stage's chip floating over it - because nothing told the stage that fullscreen had started. Fullscreen now
// makes the stage stand down, and its end brings the stage back the way turning the phone would.
// The test asks for fullscreen from its own trusted tap: the app's local-player chip would not take one in this
// browser, and a fake gesture would prove nothing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const tap = async (x, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(900);
  };
  const st = () => p.evaluate(() => ({
    fs: !!document.fullscreenElement,
    stage: document.documentElement.classList.contains('vp-land-on'),
    exit: !!document.getElementById('landExit7578')
  }));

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
    await new Promise(r => { const t = setInterval(() => { cv.getContext('2d').fillRect(0, 0, 160, 90); if (i++ > 400) { clearInterval(t); r(); } }, 80); });
    rec.stop(); await done;
    return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
  });
  await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
  await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 20000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play(); });
  await p.waitForFunction(() => !lpVideo.paused, null, { timeout: 10000 });
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(900);
  assert.equal((await st()).stage, true, 'the stage is up for the test');

  // A trusted tap that asks the page for real fullscreen.
  await p.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'fsProbe7602';
    b.textContent = 'fs';
    b.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;width:64px;height:44px';
    b.addEventListener('click', function () { document.documentElement.requestFullscreen().catch(function () {}); });
    document.body.appendChild(b);
  });
  const bb = await p.locator('#fsProbe7602').boundingBox();
  await tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  const fs = await st();
  assert.equal(fs.fs, true, 'the page is in real fullscreen');
  assert.equal(fs.stage, false, 'the stage stands down inside fullscreen');
  assert.equal(fs.exit, false, 'and its chip goes with it');

  // Leaving fullscreen brings the stage back, with no turn of the phone.
  await p.evaluate(() => { if (document.fullscreenElement) document.exitFullscreen(); });
  await p.waitForTimeout(1400);
  const after = await st();
  assert.equal(after.fs, false, 'fullscreen is over');
  assert.equal(after.stage, true, 'the stage comes back on its own');
  assert.equal(after.exit, true, 'with its way back');

  console.log('PASS the landscape stage stands down inside real fullscreen and comes back when fullscreen ends');
});
