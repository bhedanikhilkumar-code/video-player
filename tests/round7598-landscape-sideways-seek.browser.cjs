// Round 7598: sideways on the landscape stage seeks by ten seconds.
// Seeking is what a thumb reaches for in full screen, and the stage had no gesture for it. A sideways swipe on
// the picture moves ten seconds either way and says where it landed; a downward swipe still leaves the stage,
// and a swipe that starts on the control strip is still the control strip's own.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const swipe = async (x, y, dx, dy) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 6, y: y + dy * i / 6 }] }); await p.waitForTimeout(20); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(500);
  };
  const st = () => p.evaluate(() => {
    const hint = document.getElementById('landHint7598');
    return { stage: document.documentElement.classList.contains('vp-land-on'), t: lpVideo.currentTime,
      hint: hint ? hint.textContent : null, live: hint ? hint.getAttribute('aria-live') : null, role: hint ? hint.getAttribute('role') : null,
      shown: hint ? hint.classList.contains('show') : false };
  });
  const clock = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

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
  await p.waitForFunction(() => lpVideo.currentTime > 1.5, null, { timeout: 15000 });
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(800);
  const start = await st();
  assert.equal(start.stage, true, 'the stage is up for the test');
  assert.ok(start.t > 1, `the video is a few seconds in (${start.t.toFixed(1)})`);
  // Pause so the clock stands still while the gesture is measured; the stage stays up when paused.
  await p.evaluate(() => lpVideo.pause());
  await p.waitForTimeout(300);
  const t0 = (await st()).t;

  // Forward: ten seconds, and the hint says where it landed.
  await swipe(422, 150, 130, 0);
  const fwd = await st();
  assert.ok(Math.abs(fwd.t - (t0 + 10)) < 1.2, `a right swipe seeks ten seconds forward (${t0.toFixed(1)} -> ${fwd.t.toFixed(1)})`);
  assert.equal(fwd.stage, true, 'and the stage stays up');
  assert.equal(fwd.shown, true, 'the hint shows');
  assert.equal(fwd.hint, clock(fwd.t) + ' / ' + clock(await p.evaluate(() => lpVideo.duration)), `the hint reads the position it landed on (${fwd.hint})`);
  assert.equal(fwd.live, 'polite', 'the hint is a live region, so a screen reader says the position');
  assert.equal(fwd.role, 'status', 'as a status');

  // Back: ten seconds.
  await swipe(422, 150, -130, 0);
  const back = await st();
  assert.ok(Math.abs(back.t - t0) < 1.2, `a left swipe seeks ten seconds back (${fwd.t.toFixed(1)} -> ${back.t.toFixed(1)})`);

  // A downward swipe still leaves the stage, and does not seek.
  const beforeDown = await st();
  await swipe(422, 120, 0, 140);
  const afterDown = await st();
  assert.equal(afterDown.stage, false, 'a downward swipe still leaves the stage');
  assert.ok(Math.abs(afterDown.t - beforeDown.t) < 2, `and did not seek (${beforeDown.t.toFixed(1)} -> ${afterDown.t.toFixed(1)})`);

  // A swipe that starts on the control strip does nothing to the position.
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(700);
  if (await p.evaluate(() => document.documentElement.classList.contains('vp-land-on'))) {
    const beforeStrip = await st();
    await swipe(422, 380, 130, 0);
    const afterStrip = await st();
    assert.ok(Math.abs(afterStrip.t - beforeStrip.t) < 6, `a swipe on the control strip does not seek by the gesture (${beforeStrip.t.toFixed(1)} -> ${afterStrip.t.toFixed(1)})`);
  }

  console.log('PASS sideways on the landscape stage seeks ten seconds each way and says where it landed, while a downward swipe still leaves');
});
