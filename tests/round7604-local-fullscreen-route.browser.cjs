// Round 7604: the local player's full-screen route, in and out, both ways up.
// The route had no test at all. Portrait: the chip takes the video full screen, leaving gives the page back with
// the video in its own place. Sideways: the same, and because the landscape stage is on, leaving fullscreen puts
// the stage back rather than dumping the person on the page.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const st = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const r = v.getBoundingClientRect();
    return { fs: !!document.fullscreenElement, fsId: document.fullscreenElement ? (document.fullscreenElement.id || document.fullscreenElement.tagName) : null,
      stage: document.documentElement.classList.contains('vp-land-on'), iw: innerWidth, ih: innerHeight,
      vid: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } };
  });
  const play = async () => {
    const bytes = await p.evaluate(async () => {
      const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90;
      const rec = new MediaRecorder(cv.captureStream(10), { mimeType: 'video/webm' });
      const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      const done = new Promise(r => rec.onstop = r);
      rec.start(); let i = 0;
      await new Promise(r => { const t = setInterval(() => { cv.getContext('2d').fillRect(0, 0, 160, 90); if (i++ > 300) { clearInterval(t); r(); } }, 80); });
      rec.stop(); await done;
      return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
    });
    await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
    await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 20000 });
    await p.evaluate(() => { lpVideo.muted = true; lpVideo.loop = true; return lpVideo.play(); });
    await p.waitForFunction(() => !lpVideo.paused, null, { timeout: 10000 });
  };

  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await play();

  // Portrait: in and out.
  const before = await st();
  await p.locator('#lpFullBtn').click({ timeout: 15000 });
  await p.waitForTimeout(700);
  const fs = await st();
  assert.equal(fs.fs, true, 'the chip takes the video full screen');
  assert.equal(fs.fsId, 'lpFullWrap', `and the full-screen element is the wrapper that holds the video (${fs.fsId})`);
  assert.ok(fs.vid.w === fs.iw && fs.vid.h === fs.ih, `the video fills the screen (${JSON.stringify(fs.vid)})`);
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForTimeout(800);
  const back = await st();
  assert.equal(back.fs, false, 'leaving full screen gives the page back');
  assert.equal(back.vid.w, before.vid.w, `the video is back at its own width (${before.vid.w} -> ${back.vid.w})`);
  assert.equal(back.vid.h, before.vid.h, `and its own height (${before.vid.h} -> ${back.vid.h})`);
  assert.equal(back.stage, false, 'and no stage, because the phone is upright');

  // Sideways: in, then out into the stage.
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(800);
  assert.equal((await st()).stage, true, 'sideways with the video playing, the stage is up');
  // The stage covers the page, so fullscreen is asked for from a trusted tap of the test's own button; the
  // app's chip route is the portrait half above.
  await p.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'fsProbe7604';
    b.textContent = 'fs';
    b.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;width:64px;height:44px';
    b.addEventListener('click', function () { document.documentElement.requestFullscreen().catch(function () {}); });
    document.body.appendChild(b);
  });
  const pb = await p.locator('#fsProbe7604').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pb.x + pb.width / 2, y: pb.y + pb.height / 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(900);
  const wide = await st();
  assert.equal(wide.fs, true, 'sideways, the chip still takes it full screen');
  assert.equal(wide.stage, false, 'and the stage stands down inside full screen');
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForTimeout(1000);
  const after = await st();
  assert.equal(after.fs, false, 'leaving full screen sideways ends full screen');
  assert.equal(after.stage, true, 'and the stage comes back, not a bare page');

  console.log('PASS the local full-screen route works upright and sideways, and sideways it hands back to the landscape stage');
});
