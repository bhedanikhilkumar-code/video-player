// Run with: node tests/round12539-lane13-the-bar-comes-onto-the-full-screen.browser.cjs
//
// Round 12539 (lane 13): in full screen the app's own bar is on the picture, and keyboard focus survives the move.
//
// Measured before this round: full screen was the picture alone. The app's controls live in the page, outside whichever
// element goes full screen (#frameBox for a link, #lpFullWrap for a local file), so the person got the browser's plain strip
// and nothing of the app. The bar is now moved into the full-screen element while it lasts and put back on the way out, so
// every existing reading of document.fullscreenElement keeps its meaning.
//
// The asymmetry is on purpose: over a frame we do not own the pointer never reaches this document, so a bar hidden there
// could only be recalled by keyboard - a trap on a phone - and a link keeps its bar. Over our own video the events reach us,
// so the local bar hides after three seconds without input and returns on a move, a tap or a key.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const video = require('./round548-video-fixture.cjs');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 844, height: 390 });
  await boot();

  // ---- a local file: the bar comes on, hides, comes back, and goes home with focus intact
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const b = document.getElementById('lpFullBtn'); b.focus(); b.click(); });
  await p.waitForTimeout(1200);

  const localIn = () => p.evaluate(() => {
    const fe = document.fullscreenElement, v = document.getElementById('lpVideo'), seek = document.getElementById('lpSeekWrap');
    if (!fe) return { fs: null };
    const vb = v.getBoundingClientRect();
    return {
      fs: fe.id,
      seekIn: !!seek && fe.contains(seek),
      barOpacity: seek ? getComputedStyle(seek).opacity : null,
      idle: fe.classList.contains('vp-fs-idle12540'),
      pic: [Math.round(vb.width), Math.round(vb.height)],
      vp: [innerWidth, innerHeight],
      active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null
    };
  });
  const a = await localIn();
  assert.equal(a.fs, 'lpFullWrap', 'the local file still full-screens its own wrap: ' + a.fs);
  assert.equal(a.seekIn, true, 'and the app\'s seek strip is inside that screen');
  assert.equal(a.barOpacity, '1', 'visible when the screen opens');
  assert.ok(a.pic[0] >= a.vp[0] - 2 && a.pic[1] >= a.vp[1] - 2, 'the picture fills the screen: ' + JSON.stringify(a.pic) + ' in ' + JSON.stringify(a.vp));
  assert.notEqual(a.active, 'BODY', 'keyboard focus is somewhere real after the move, not dropped: ' + a.active);

  await p.mouse.move(420, 100);
  await p.waitForTimeout(4000);
  const b = await localIn();
  assert.equal(b.idle, true, 'three seconds without input puts the bar away');
  assert.equal(b.barOpacity, '0', 'and it is really hidden: ' + b.barOpacity);
  await p.mouse.move(430, 110);
  await p.waitForTimeout(400);
  const c = await localIn();
  assert.equal(c.idle, false, 'a mouse move brings it back');
  assert.equal(c.barOpacity, '1', 'and it is really back: ' + c.barOpacity);

  await p.evaluate(() => document.exitFullscreen().catch(() => {}));
  await p.waitForTimeout(700);
  const home = await p.evaluate(() => ({
    fs: document.fullscreenElement && document.fullscreenElement.id,
    stillMoved: !!document.querySelector('.vp-fs-bar12540'),
    active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null
  }));
  assert.equal(home.fs, null, 'full screen ends');
  assert.equal(home.stillMoved, false, 'the bar goes back where it came from');
  assert.equal(home.active, 'lpFullBtn', 'and focus is back on the chip that asked for full screen: ' + home.active);

  // ---- a link: the bar comes on and stays, because the pointer never reaches us over the frame
  await fake.install(p);
  await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = document.getElementById('lpFullBtn'); b.focus(); b.click(); });
  await p.waitForTimeout(1200);
  const linkIn = await p.evaluate(() => {
    const fe = document.fullscreenElement, tools = document.getElementById('miniTools'), fr = document.querySelector('#frameBox iframe');
    if (!fe) return { fs: null };
    const fb = fr ? fr.getBoundingClientRect() : null;
    return { fs: fe.id, toolsIn: !!tools && fe.contains(tools), frame: fb ? [Math.round(fb.width), Math.round(fb.height)] : null, vp: [innerWidth, innerHeight], active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null };
  });
  assert.equal(linkIn.fs, 'frameBox', 'a link still full-screens its frame: ' + linkIn.fs);
  assert.equal(linkIn.toolsIn, true, 'and the app\'s bar is inside that screen');
  assert.ok(linkIn.frame[0] >= linkIn.vp[0] - 2 && linkIn.frame[1] >= linkIn.vp[1] - 2, 'the frame fills the screen: ' + JSON.stringify(linkIn.frame) + ' in ' + JSON.stringify(linkIn.vp));
  assert.notEqual(linkIn.active, 'BODY', 'focus is not dropped here either: ' + linkIn.active);

  await p.mouse.move(420, 100);
  await p.waitForTimeout(4000);
  const stay = await p.evaluate(() => {
    const fe = document.fullscreenElement, tools = document.getElementById('miniTools');
    return { idle: fe.classList.contains('vp-fs-idle12540'), op: getComputedStyle(tools).opacity };
  });
  assert.equal(stay.idle, false, 'a link keeps its bar: hiding it here would leave a phone with no way back');
  assert.equal(stay.op, '1', 'and it is visible: ' + stay.op);

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the bar comes onto the full screen for both players, hides only where the events reach us, goes home with focus, and the picture fills the screen.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
