// Round 12804 (worker 8): 10031's keyboard reservation was measured in portrait only - 390x844 with a 320px keyboard, where the
// dock's top is 418, the keyboard starts at 524, so 106px of the dock is still visible and the page reserves exactly that 106.
// The contract it wrote is "reserve the part of the dock that is above the keyboard, and keep the page's own room", and it was
// never measured in landscape, where the band is a different shape. Measured at 640x360 with the same 320px keyboard: the dock
// sits at 192..344 and the keyboard top is 40, so the sliver is 0 and the reservation must be 0 - reserving a dock nobody can
// see is the defect 10031 removed, and reserving it again in landscape would bring it back.
// The keyboard is faked through visualViewport (height, offsetTop, both resizes), the way 10031 fakes it: a fake that paints
// nothing, so every reading here is the app's own arithmetic against innerHeight and --vp-kb, not a hit test.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const measure = async () => p.evaluate(() => {
    const d = document.getElementById('playerDock'), r = d.getBoundingClientRect();
    const kb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vp-kb')) || 0;
    const pad = parseFloat(getComputedStyle(document.body).paddingBottom);
    const keyboardTop = innerHeight - kb;
    return { kb, pad, dockTop: Math.round(r.top), dockBottom: Math.round(r.bottom), keyboardTop,
      sliver: Math.max(0, Math.round(Math.min(r.bottom, keyboardTop) - r.top)), room: Math.round(keyboardTop - pad), cls: document.documentElement.className, vh: innerHeight };
  });
  const settle = async () => { let prev = '', same = 0; for (let i = 0; i < 12 && same < 3; i++) { await p.waitForTimeout(300); const s = JSON.stringify(await measure()); if (s === prev) same++; else { same = 0; prev = s; } } return JSON.parse(prev); };
  const kbOn = async (kb) => { await p.evaluate((h) => {
    const vv = window.visualViewport;
    try { Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - h }); } catch (e) {}
    try { Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 }); } catch (e) {}
    vv.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));
  }, kb); await p.waitForTimeout(700); };
  const openPlayer = async () => {
    await boot(); await p.waitForTimeout(600);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'); await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1100);
    // the dock has to be scrolled into its docked state, and the pad kept off screen so pad-live does not hide the dock
    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  };

  // portrait: 10031's own case, the control
  await p.setViewportSize({ width: 390, height: 844 });
  await openPlayer();
  const before = await settle();
  assert.equal(before.kb, 0, 'no keyboard yet in portrait');
  await kbOn(320);
  const m = await settle();
  assert.ok(/vp-kb-open/.test(m.cls), 'the app took the keyboard in portrait (' + m.cls + ')');
  assert.equal(m.kb, 320, 'the keyboard reads 320 in portrait (' + m.kb + ')');
  assert.ok(m.sliver > 0, 'part of the dock is still above the keyboard in portrait (sliver ' + m.sliver + ')');
  assert.ok(m.pad >= m.sliver - 1, 'the page reserves the visible part of the dock in portrait (reserved ' + m.pad + ' vs sliver ' + m.sliver + ')');
  assert.ok(m.room >= 300, 'the page keeps room to type in portrait (' + m.room + ' of ' + m.keyboardTop + ')');
  console.log('portrait 390x844: dock top ' + m.dockTop + ', keyboard top ' + m.keyboardTop + ', sliver ' + m.sliver + ', reserved ' + m.pad + ', room ' + m.room);

  // landscape: the case that was never measured
  await p.setViewportSize({ width: 640, height: 360 });
  await p.waitForTimeout(400); await p.evaluate(() => window.dispatchEvent(new Event('resize')));
  await openPlayer();
  const lBefore = await settle();
  assert.equal(lBefore.kb, 0, 'no keyboard yet in landscape');
  await kbOn(320);
  const l = await settle();
  assert.ok(/vp-kb-open/.test(l.cls), 'the app took the keyboard in landscape (' + l.cls + ')');
  assert.equal(l.kb, 320, 'the keyboard reads 320 in landscape (' + l.kb + ')');
  assert.equal(l.keyboardTop, l.vh - 320, 'the keyboard top is innerHeight minus the keyboard in landscape (' + l.keyboardTop + ' of ' + l.vh + ')');
  assert.ok(l.sliver <= 1, 'the dock is entirely behind the keyboard at 640x360 with a 320px keyboard (sliver ' + l.sliver + ', dock ' + l.dockTop + '..' + l.dockBottom + ', keyboard top ' + l.keyboardTop + ')');
  assert.ok(l.pad <= 1, 'the page reserves nothing for a dock nobody can see in landscape (reserved ' + l.pad + ' vs sliver ' + l.sliver + ')');
  assert.ok(l.room >= l.keyboardTop - 1, 'the page keeps its own room in landscape (room ' + l.room + ' of ' + l.keyboardTop + ')');
  console.log('PASS 10031\'s reservation holds in both orientations: portrait sliver ' + m.sliver + ' reserved ' + m.pad + ', landscape sliver ' + l.sliver + ' reserved ' + l.pad + ' with ' + l.room + 'px of room');
});
