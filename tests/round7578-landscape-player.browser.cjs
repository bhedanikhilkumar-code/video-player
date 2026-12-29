// Round 7578: turning the phone sideways while a video is playing takes the screen.
// Rotating already reflowed the layout correctly, but it left the player about a thousand pixels down the page,
// so the video you were already watching was the one thing you could not see. While something is playing and the
// phone is sideways, the player takes the screen; turning back gives the page back exactly where it was. Only
// while playing - a paused video must not jump to full screen - and the chip in the player row turns it off for
// good on this device.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const land = () => p.evaluate(() => ({
    on: document.documentElement.classList.contains('vp-land-on'),
    lp: document.documentElement.classList.contains('vp-land-lp'),
    exit: !!document.getElementById('landExit7578'),
    y: Math.round(window.scrollY),
    rect: (() => { const r = document.getElementById('lpVideo').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })(),
    t: lpVideo.currentTime, rate: lpVideo.playbackRate, loop: lpVideo.loop, paused: lpVideo.paused
  }));
  const rotate = async (w, h) => { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(800); };

  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'the test device is a phone');

  // A real, playable local video.
  const bytes = await p.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90;
    const x = cv.getContext('2d');
    const rec = new MediaRecorder(cv.captureStream(10), { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => rec.onstop = r);
    rec.start(); let i = 0;
    await new Promise(r => { const t = setInterval(() => { x.fillStyle = i % 2 ? '#2266aa' : '#aa6622'; x.fillRect(0, 0, 160, 90); x.fillStyle = '#fff'; x.fillText(String(i++), 20, 40); if (i > 60) { clearInterval(t); r(); } }, 80); });
    rec.stop(); await done;
    return Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer()));
  });
  await p.locator('#lpFile').setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(bytes) });
  await p.waitForFunction(() => lpVideo.readyState >= 2 && lpVideo.videoWidth > 0, null, { timeout: 15000 });

  // A paused video must not take the screen.
  await rotate(844, 390);
  assert.equal((await land()).on, false, 'a paused video does not jump to full screen when the phone turns');
  await rotate(390, 844);

  // Playing, scrolled away from the player, then sideways.
  await p.evaluate(() => { lpVideo.muted = true; lpVideo.playbackRate = 1.5; lpVideo.loop = true; return lpVideo.play(); });
  await p.waitForFunction(() => !lpVideo.paused, null, { timeout: 10000 });
  await p.evaluate(() => window.scrollTo(0, 400));
  await p.waitForTimeout(300);
  const before = await land();
  assert.equal(before.on, false, 'nothing is taken while the phone is upright');
  await rotate(844, 390);
  const wide = await land();
  assert.equal(wide.on, true, 'playing and sideways takes the screen');
  assert.equal(wide.lp, true, 'the local video is the one lifted');
  assert.ok(Math.abs(wide.rect.w - 844) <= 2 && Math.abs(wide.rect.h - 390) <= 2 && wide.rect.x <= 2 && wide.rect.y <= 2, `the video fills the screen (${JSON.stringify(wide.rect)})`);
  assert.ok(wide.t > before.t, `playback kept going across the turn (${before.t.toFixed(2)} -> ${wide.t.toFixed(2)})`);
  assert.equal(wide.rate, 1.5, 'the speed is kept');
  assert.equal(wide.loop, true, 'the loop is kept');
  assert.equal(wide.exit, true, 'there is a chip to drop back to the page');
  const top = await p.evaluate(() => {
    const el = document.elementFromPoint(Math.round(innerWidth / 2), Math.round(innerHeight / 2));
    return el ? (el.id || el.tagName) : '';
  });
  assert.equal(top, 'lpVideo', `the video is what is on screen, not the page behind it (${top})`);

  // The chip drops out without turning the phone back.
  const box = await p.locator('#landExit7578').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(700);
  const out = await land();
  assert.equal(out.on, false, 'the chip gives the page back');
  assert.equal(out.exit, false, 'and the chip goes away with it');
  assert.ok(out.rect.w < 844, `the video is back in its place (${JSON.stringify(out.rect)})`);
  assert.equal(out.y, before.y, `the page is exactly where it was (${before.y} -> ${out.y})`);

  // Sideways again while still playing, then upright: it takes the screen and gives it back by itself.
  await rotate(390, 844);
  await rotate(844, 390);
  assert.equal((await land()).on, true, 'turning sideways again takes the screen again');
  await rotate(390, 844);
  const back = await land();
  assert.equal(back.on, false, 'turning upright gives the page back');
  assert.equal(back.y, before.y, `and leaves it where it was (${before.y} -> ${back.y})`);

  // The chip in the player row turns the whole thing off, and remembers it.
  await p.evaluate(() => document.getElementById('landAutoBtn7578').click());
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-land-auto.v1')), '0', 'the choice is remembered on this device');
  await rotate(844, 390);
  assert.equal((await land()).on, false, 'with the chip off, turning sideways leaves the page alone');

  console.log('PASS a playing video takes the screen when the phone turns sideways, the chip gives the page back where it was, and the chip in the player row turns it off for good');
});
