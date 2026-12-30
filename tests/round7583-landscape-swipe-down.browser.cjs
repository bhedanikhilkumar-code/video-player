// Round 7583: a downward swipe on the landscape stage puts it away.
// The chip is a target you have to aim at; a thumb on a full-screen video swipes down. The stage's own picture
// takes the gesture, and the video's own controls keep theirs: a swipe that starts on the control strip at the
// bottom, or that goes up or sideways, leaves the stage alone.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const swipe = async (x, y, dx, dy) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 6, y: y + dy * i / 6 }] }); await p.waitForTimeout(20); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(500);
  };
  const st = () => p.evaluate(() => ({ on: document.documentElement.classList.contains('vp-land-on'), y: Math.round(window.scrollY) }));

  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  const bytes = await p.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90;
    const x = cv.getContext('2d');
    const rec = new MediaRecorder(cv.captureStream(10), { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => rec.onstop = r);
    rec.start(); let i = 0;
    await new Promise(r => { const t = setInterval(() => { x.fillStyle = '#123'; x.fillRect(0, 0, 160, 90); if (i++ > 110) { clearInterval(t); r(); } }, 80); });
    rec.stop(); await done;
    return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
  });
  await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
  await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 15000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play(); });
  await p.waitForFunction(() => !lpVideo.paused, null, { timeout: 10000 });
  await p.evaluate(() => window.scrollTo(0, 400));
  await p.waitForTimeout(200);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(800);
  assert.equal((await st()).on, true, 'the stage is up for the test');

  // Sideways and upward swipes leave it alone.
  await swipe(422, 150, -140, 0);
  assert.equal((await st()).on, true, 'a sideways swipe leaves the stage up');
  await swipe(422, 200, 0, -120);
  assert.equal((await st()).on, true, 'an upward swipe leaves the stage up');

  // A swipe on the control strip at the bottom is the video's own control, not this gesture. It pauses the
  // video, and a paused stage stays up - only a finished file or a turn back gives the page back.
  await swipe(422, 380, 0, 60);
  const paused = await p.evaluate(() => ({ on: document.documentElement.classList.contains('vp-land-on'), paused: lpVideo.paused }));
  assert.equal(paused.on, true, 'a swipe starting on the control strip leaves the stage up');
  assert.equal(paused.on, true, 'and that gesture was not taken as the dismiss');
  await p.evaluate(() => lpVideo.play());
  await p.waitForTimeout(400);

  // Down puts it away, exactly where the page was.
  await swipe(422, 120, 0, 140);
  const out = await st();
  assert.equal(out.on, false, 'a downward swipe on the picture puts the stage away');
  assert.equal(out.y, 400, `and leaves the page where it was (${out.y})`);

  console.log('PASS a downward swipe on the landscape stage puts it away, while sideways, upward and control-strip swipes leave it alone');
});
