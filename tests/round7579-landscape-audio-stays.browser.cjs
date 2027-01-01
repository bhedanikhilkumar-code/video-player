// Round 7579: the landscape player is for a video, not for a song.
// A file with no picture has nothing to put on the screen, so lifting the local player's section for it filled
// the screen with black and hid the page behind it - the one thing a person listening to music does not want
// when they turn the phone. A file only counts once it has a picture; a real video still takes the screen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2); return b; }
  const state = () => p.evaluate(() => ({ on: document.documentElement.classList.contains('vp-land-on'), exit: !!document.getElementById('landExit7578'), y: Math.round(window.scrollY) }));
  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);

  // A song, playing, phone turned sideways.
  await p.locator('#lpFile').setInputFiles({ name: 'song.wav', mimeType: 'audio/wav', buffer: wav(30) });
  await p.waitForFunction(() => lpVideo.readyState >= 1 && lpVideo.duration > 10, null, { timeout: 15000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play(); });
  await p.waitForFunction(() => !lpVideo.paused, null, { timeout: 10000 });
  assert.equal(await p.evaluate(() => lpVideo.videoWidth), 0, 'the song has no picture');
  await p.evaluate(() => window.scrollTo(0, 400));
  await p.waitForTimeout(200);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(800);
  const song = await state();
  assert.equal(song.on, false, 'a song playing does not take the screen');
  assert.equal(song.exit, false, 'and offers no way back, because nothing was taken');
  assert.equal(song.y, 400, `the page is exactly where it was (${song.y})`);
  const pageStillThere = await p.evaluate(() => {
    const el = document.elementFromPoint(Math.round(innerWidth / 2), Math.round(innerHeight / 2));
    return el ? !!(el.closest && el.closest('#lpVideo') === el) : false;
  });
  assert.equal(pageStillThere, false, 'the page is on screen, not a black stage');

  // A real video still takes it.
  const bytes = await p.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90;
    const x = cv.getContext('2d');
    const rec = new MediaRecorder(cv.captureStream(10), { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => rec.onstop = r);
    rec.start(); let i = 0;
    await new Promise(r => { const t = setInterval(() => { x.fillStyle = '#123'; x.fillRect(0, 0, 160, 90); if (i++ > 40) { clearInterval(t); r(); } }, 80); });
    rec.stop(); await done;
    return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
  });
  await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
  await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 15000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play(); });
  await p.waitForFunction(() => !lpVideo.paused, null, { timeout: 10000 });
  await p.waitForTimeout(600);
  const video = await state();
  assert.equal(video.on, true, 'a video with a picture still takes the screen');
  assert.equal(video.exit, true, 'with its way back');

  console.log('PASS a song playing leaves the page alone when the phone turns sideways, and a real video still takes the screen');
});
