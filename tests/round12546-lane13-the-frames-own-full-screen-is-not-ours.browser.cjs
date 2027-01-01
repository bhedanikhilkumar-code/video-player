// Run with: node tests/round12546-lane13-the-frames-own-full-screen-is-not-ours.browser.cjs
//
// Round 12546 (lane 13): when the frame's own player takes the whole screen, our app knows it is not ours, offers the way out,
// and does not fight it on a rotation.
//
// How to reproduce this state, because it is not obvious: the frame is cross-origin, so clicking inside a fixture for it
// times out and proves nothing - a click that was never going to land. What works is asking the frame element itself to go
// full screen from a real gesture on our page; that is the same request the frame's own button makes, and the browser grants
// it to the element. That puts the page in the state where the frame owns the screen and our state is still live.
//
// Measured at the tip: document.fullscreenElement is the IFRAME (not #frameBox, not #lpFullWrap), the full-screen chip reads
// "Exit full screen" and pressing it exits, and a rotation in that state changes nothing - the frame keeps the screen and our
// auto-rotate does not try to take it.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    const flat = () => ({ matches: true, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    window.__mq = { matches: false, listeners: [], addEventListener(t, f) { if (t === 'change') this.listeners.push(f); }, removeEventListener() {}, addListener(f) { this.listeners.push(f); }, removeListener() {} };
    window.__turn = (land) => { window.__mq.matches = !!land; window.__mq.listeners.slice().forEach((f) => f({ matches: !!land })); };
    window.matchMedia = (q) => { if (q === '(pointer: coarse)') return flat(); if (q === '(orientation: landscape)') return window.__mq; return mm(q); };
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  await fake.install(p);
  await p.evaluate(() => {
    const inp = document.querySelector('#url, #linkInput, input[type="url"]');
    inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
  assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');
  await p.waitForTimeout(2000);
  // the chip on, so our auto-rotate believes it may act
  await p.evaluate(() => { const b = document.getElementById('fsLandBtn311'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });

  const read = () => p.evaluate(() => {
    const fe = document.fullscreenElement;
    return { fe: fe ? (fe.id || fe.tagName) : null, isIframe: !!(fe && fe.tagName === 'IFRAME'), chip: (document.getElementById('lpFullBtn') || {}).textContent, playing: !!(window.__vpIsPlaying && window.__vpIsPlaying()) };
  });
  assert.equal((await read()).fe, null, 'premise: nothing is full screen to begin with');

  // the frame's own player takes the screen, from a real gesture on our page
  await p.evaluate(() => {
    document.addEventListener('click', function once() {
      document.removeEventListener('click', once, true);
      var fr = document.querySelector('#frameBox iframe');
      if (fr && fr.requestFullscreen) fr.requestFullscreen().catch(function () {});
    }, true);
  });
  await p.mouse.click(200, 120);
  await p.waitForTimeout(1500);
  const mine = await read();
  assert.equal(mine.isIframe, true, 'the screen belongs to the frame, and our side can tell: ' + mine.fe);
  assert.notEqual(mine.fe, 'frameBox', 'it is not one of our own elements: ' + mine.fe);
  assert.equal(mine.chip, 'Exit full screen', 'and the chip offers the way out: ' + mine.chip);

  // a rotation while the frame owns the screen
  await p.evaluate(() => window.__turn(true));
  await p.waitForTimeout(1200);
  const turned = await read();
  assert.equal(turned.isIframe, true, 'a rotation leaves the frame holding the screen: ' + turned.fe);
  assert.equal(turned.chip, 'Exit full screen', 'and the way out is still offered: ' + turned.chip);

  // and the way out works
  await p.evaluate(() => { const b = document.getElementById('lpFullBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const out = await read();
  assert.equal(out.fe, null, 'pressing the chip leaves that screen: ' + out.fe);
  assert.equal(out.chip, 'Full screen', 'and the chip goes back to offering it: ' + out.chip);
  assert.equal(out.playing, true, 'with the link still playing');

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the frame\'s own full screen is recognised as not ours, the chip exits it, and a rotation does not fight it.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
